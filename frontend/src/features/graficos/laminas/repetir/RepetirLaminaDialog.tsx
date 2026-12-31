// Repetir una lámina para otras preguntas (decisión de Gonzalo, 20-12). Se elige en una lista las preguntas de la misma
// escala que existen en todos los públicos de la lámina; cada una da una copia justo después de la original, con la
// misma forma, públicos, formato y textos. Todo entra en un paso que se deshace.

import { useMemo, useState } from "react";
import { CopyPlus, Search } from "../../../../vendor/lucide-react";
import type { Slide } from "../../../../api/graficos";
import { Dialog } from "../../../../components/Dialog";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { toast } from "../../../../components/toasterStore";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { graficadorDisplayName } from "../../graficadorDisplay";
import { nuevoIdLamina, usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { nombreBase } from "../modeloMaqueta";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { nombreLamina } from "../selectores/etiquetas";
import { ajustesDeLamina, textosDeLamina } from "./resumenLamina";
import type { VarWithSource } from "../../useVariables";
import { PANEL_REPETIR_LAMINA } from "./panelRepetir";
import { lecturaRepetir, type OpcionRepetir } from "./opcionesRepetir";
import { escalaDePremisa, insertarCopias } from "./repetirLamina";
import "../estructuraInforme.css";
import "./repetirLamina.css";

type Props = { slide: Slide; posicion: number; variables: readonly VarWithSource[] };

const normal = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function RepetirLaminaDialog({ slide, posicion, variables }: Props) {
  const panel = usePanelDireccionable(PANEL_REPETIR_LAMINA);
  if (!panel.abierto) return null;
  return <Contenido slide={slide} posicion={posicion} variables={variables} cerrar={panel.cerrar} />;
}

function Contenido({ slide, posicion, variables, cerrar }: Props & { cerrar: () => void }) {
  const transformar = usePlanStore((s) => s.transformarLaminas);
  const select = usePlanStore((s) => s.select);
  const undo = usePlanStore((s) => s.undo);
  const slides = usePlanStore((s) => s.plan.slides);
  const { graficadoresById, slidesById } = useGraficosRegistry();
  const lectura = useMemo(() => lecturaRepetir(slide, variables, slides), [slide, variables, slides]);
  const lista = lectura.ok ? lectura.opciones : [];
  const enBloque = lectura.ok && lectura.modo === "bloque";
  // Lo que cada copia conserva, para que se sepa qué sale antes de crearla.
  const conserva = useMemo(() => {
    if (!lectura.ok) return [];
    const formas = [...new Set(graficosDeLamina(slide).map((g) => graficadorDisplayName(g.grafico.graficador, graficadoresById[g.grafico.graficador])))];
    const meta = slidesById[slide.tipo];
    const { bases } = lectura.muestra;
    const filas: { rotulo: string; valor: string }[] = [
      { rotulo: "Lámina", valor: nombreLamina(slide.tipo, meta) },
      { rotulo: formas.length > 1 ? "Formas" : "Forma", valor: formas.join(", ") },
    ];
    if (bases.length) filas.push({ rotulo: bases.length > 1 ? "Públicos" : "Público", valor: bases.map(nombreBase).join(", ") });
    const escala = escalaDePremisa(lectura.muestra, variables);
    if (escala) filas.push({ rotulo: "Escala", valor: escala });
    const ajustes = ajustesDeLamina(slide, graficadoresById);
    filas.push({ rotulo: "Ajustes", valor: ajustes.length ? ajustes.join("; ") : "Los de fábrica" });
    const textos = textosDeLamina(slide, meta);
    if (textos.length) filas.push({ rotulo: "Textos", valor: textos.join(", ") });
    return filas;
  }, [lectura, slide, graficadoresById, slidesById, variables]);
  const [elegidas, setElegidas] = useState<ReadonlySet<string>>(new Set());
  const [consulta, setConsulta] = useState("");

  const visibles = useMemo(() => {
    const q = normal(consulta.trim());
    return q ? lista.filter((c) => normal(`${c.rotulo} ${c.detalle ?? ""}`).includes(q)) : lista;
  }, [lista, consulta]);
  const secciones = useMemo(() => {
    const m = new Map<string, OpcionRepetir[]>();
    for (const c of visibles) m.set(c.grupo, [...(m.get(c.grupo) ?? []), c]);
    return [...m.entries()];
  }, [visibles]);
  const todasVisibles = visibles.length > 0 && visibles.every((c) => elegidas.has(c.id));

  const alternar = (nombre: string, on: boolean) => setElegidas((prev) => {
    const s = new Set(prev);
    if (on) s.add(nombre); else s.delete(nombre);
    return s;
  });
  const alternarVisibles = () => setElegidas((prev) => {
    const s = new Set(prev);
    for (const c of visibles) { if (todasVisibles) s.delete(c.id); else s.add(c.id); }
    return s;
  });

  const crear = () => {
    if (!lectura.ok || !elegidas.size) return;
    // En el orden del cuestionario, no en el orden en que se marcaron.
    const copias: Slide[] = lista.filter((c) => elegidas.has(c.id)).map((c) => ({
      id: nuevoIdLamina(),
      tipo: slide.tipo,
      payload: lectura.copiar(c.id),
    }));
    transformar((slides) => insertarCopias(slides, slide.id, copias));
    select(copias[0].id);
    cerrar();
    const texto = copias.length === 1 ? "1 lámina creada" : `${formatoConteo(copias.length)} láminas creadas`;
    toast.exito(texto, { detalle: `Después de la lámina ${posicion}`, accion: { label: "Deshacer", onSelect: () => { undo(); select(slide.id); } } });
  };

  const n = elegidas.size;
  // Sin nada que elegir el diálogo mide lo que su aviso y sólo ofrece cerrar.
  const hayLista = lista.length > 0;
  const titulo = enBloque ? "Repetir para otros bloques" : "Repetir para otras preguntas";
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) cerrar(); }}
      size="md"
      cambiosSinGuardar={{ cantidad: n, guardar: crear, etiqueta: "Crear" }}
      // Alto fijo solo con una lista larga: al filtrar no salta el diálogo; con pocas preguntas no queda espacio vacío.
      alto={hayLista && lista.length > 8 ? "fijo" : "contenido"}
      icon={<CopyPlus size={16} aria-hidden="true" />}
      title={titulo}
      subtitle={lectura.ok ? `Lámina ${posicion}: ${lectura.actual}` : `Lámina ${posicion}`}
      closeLabel={`Cerrar ${titulo.toLowerCase()}`}
      bodyClassName="pulso-f6-repetir-cuerpo"
      footerStatus={hayLista
        ? (n ? `${formatoConteo(n)} ${enBloque ? (n === 1 ? "elegido, va" : "elegidos, van") : (n === 1 ? "elegida, va" : "elegidas, van")} después de la lámina ${posicion}` : (enBloque ? "Ninguno elegido" : "Ninguna elegida"))
        : undefined}
      footer={hayLista ? (
        <>
          <PulsoButton variant="secondary" onClick={cerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" onClick={crear} disabled={!n}>
            {n > 1 ? `Crear ${formatoConteo(n)} láminas` : "Crear la lámina"}
          </PulsoButton>
        </>
      ) : (
        <PulsoButton variant="secondary" onClick={cerrar}>Cerrar</PulsoButton>
      )}
    >
      {!lectura.ok ? (
        <p className="pulso-f6-repetir-motivo" role="status">{lectura.motivo}</p>
      ) : lista.length === 0 ? (
        <p className="pulso-f6-repetir-motivo" role="status">
          {enBloque ? "Ninguna otra sección tiene dos o más preguntas con la misma escala" : "Ninguna otra pregunta usa la misma escala"}{" "}
          en {lectura.muestra.bases.length > 1 ? "todos los públicos de la lámina" : "esta base"}.
        </p>
      ) : (
        <>
          <dl className="pulso-f6-repetir-conserva" aria-label="Cada copia conserva">
            {conserva.map((f) => (
              <div key={f.rotulo}>
                <dt>{f.rotulo}</dt>
                <dd>{f.valor}</dd>
              </div>
            ))}
          </dl>
          <div className="pulso-f6-repetir-herramientas">
            <label className="pulso-f6-busca pulso-f6-repetir-busca">
              <Search size={14} aria-hidden="true" />
              <input type="search" aria-label={enBloque ? "Buscar una sección o pregunta" : "Buscar una pregunta"}
                placeholder={enBloque ? "Buscar sección o pregunta" : "Buscar pregunta"} value={consulta}
                onChange={(e) => setConsulta(e.target.value)} />
            </label>
            <PulsoButton variant="secondary" size="sm" onClick={alternarVisibles} disabled={!visibles.length}>
              {todasVisibles ? "Quitar todas" : "Elegir todas"}
            </PulsoButton>
          </div>
          <Panel variant="subtle" noPadding className="pulso-f6-repetir-lista" data-qa-scroll-owner="repetir-lamina">
            {secciones.length === 0 ? (
              <p className="pulso-f6-repetir-motivo" role="status">Nada coincide con "{consulta.trim()}".</p>
            ) : secciones.map(([seccion, cs]) => (
              <section key={seccion || "sin-seccion"} className="pulso-f6-repetir-seccion" aria-label={seccion || "Sin sección"}>
                <h3 className="pulso-f6-repetir-seccion-titulo">
                  <span>{seccion || "Sin sección"}</span>
                  <span className="pulso-f6-repetir-cuenta">{formatoConteo(cs.length)}</span>
                </h3>
                <ul>
                  {cs.map((c) => (
                    <li key={c.id} className={`pulso-f6-repetir-fila${elegidas.has(c.id) ? " is-elegida" : ""}`}>
                      <PulsoSwitch size="sm" label={c.rotulo} description={c.detalle} checked={elegidas.has(c.id)}
                        onCheckedChange={(on: boolean) => alternar(c.id, on)} />
                      {c.meta && <span className="pulso-f6-repetir-usada">{c.meta}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </Panel>
        </>
      )}
    </Dialog>
  );
}
