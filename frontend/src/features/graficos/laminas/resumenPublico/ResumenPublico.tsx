// El editor de "Resumen de un público" en el panel de la lámina (Gonzalo, 29-12: "la edición del analista debe ser
// fluida"). Todo en un lugar: el público, sus cuatro preguntas con su título, y la misma lámina para los demás públicos.

import { useEffect, useId, useMemo, useState } from "react";
import { getEquivalencias, type EquivalenciaFila } from "../../../../api/equivalencias";
import { ArrowUp, CopyPlus } from "../../../../vendor/lucide-react";
import type { GraficadorRef, Slide } from "../../../../api/graficos";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { toast } from "../../../../components/toasterStore";
import { fuentesSinTablas } from "../../encuestaConTablas";
import { graficadorDisplayName } from "../../graficadorDisplay";
import { GlifoGrafico } from "../../iconos/GlifoGrafico";
import { nuevoIdLamina, usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { useVariables } from "../../useVariables";
import VariablePicker from "../../VariablePicker";
import { nombreBase } from "../modeloMaqueta";
import { insertarCopias } from "../repetir/repetirLamina";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { nombreSlot } from "../selectores/etiquetas";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { presentacionDeGrafico } from "../selectores/intencionesContar";
import { conPregunta, faltaParaPregunta, formaDeFabrica, tipoDePregunta } from "../selectores/preguntaPrimero";
import { aplicarSugerencia, buscarVariable, preguntaUnica, sugerenciaDePregunta } from "../sugerencia/modeloSugerencia";
import { SugerenciaGrafico } from "../sugerencia/SugerenciaGrafico";
import { useInventarioPublicos } from "../sugerencia/useInventarioPublicos";
import {
  acotar, conPublico, conRespuesta, fueraDelPublico, intercambiar, laminaParaPublico, lugaresDeLamina, publicoDeLamina, respuestaDelPublico, resumenes, tituloParaOtro,
  type CambioDePublico, type PublicoPorRespuesta,
} from "./modeloResumenPublico";
import "./resumenPublico.css";

type Props = { slide: Slide; onElegir: (k: number) => void; onCambiarGrafico: (k: number) => void };

const enLista = (t: readonly string[]) => (t.length > 1 ? `${t.slice(0, -1).join(", ")} y ${t[t.length - 1]}` : t[0] ?? "");

export function ResumenPublico({ slide, onElegir, onCambiarGrafico }: Props) {
  const id = useId();
  const { graficadoresById, slidesById } = useGraficosRegistry();
  const { sources, variables, baseActiva, relacionBases, scope } = useVariables();
  const slides = usePlanStore((s) => s.plan.slides);
  const { updateSlidePayload, updateSlotArgs, setSlot, transformarLaminas, undo } = usePlanStore.getState();
  const inventario = useInventarioPublicos(true, scope);
  const [elegido, setElegido] = useState<string | null>(null);
  const [respuestaElegida, setRespuestaElegida] = useState<PublicoPorRespuesta | null>(null);
  const bases = useMemo(() => fuentesSinTablas(sources, relacionBases).map((s) => s.name), [sources, relacionBases]);
  const porBase = bases.length > 1;
  const matriz = useEquivalencias(porBase);
  // Sin la matriz leída no se sabe qué pregunta es la misma en otra base: el cambio espera.
  const esperando = porBase && matriz === null;
  const filas = matriz ?? SIN_FILAS;

  const base = publicoDeLamina(slide, baseActiva) ?? elegido ?? baseActiva ?? bases[0] ?? null;
  const fuera = porBase ? fueraDelPublico(slide, base, baseActiva) : {};
  const conPreguntas = graficosDeLamina(slide).length > 0;
  // Con una sola base el público es una respuesta: los gráficos llevan el mismo filtro.
  const respuesta = porBase ? null : respuestaDelPublico(slide) ?? respuestaElegida;
  const separa = respuesta ? buscarVariable(respuesta.variable, variables, baseActiva) : null;
  const opciones = (separa?.choices ?? []).map((c) => ({ value: c.name, label: c.label?.trim() || c.name }));

  const lugares = lugaresDeLamina(slide);
  const payload = slide.payload as Record<string, unknown>;
  const deshacer = { label: "Deshacer", onSelect: () => undo() };
  const lugar = (slot: string) => nombreSlot(slot, slidesById[slide.tipo], slide);

  /** Los públicos posibles, con la lámina que resulta de pasar a cada uno. */
  const actual = porBase ? base : respuesta?.codigo ?? null;
  const publicos = porBase ? bases.map((b) => ({ value: b, label: nombreBase(b) })) : opciones;
  const nombreDe = (v: string | null) => publicos.find((p) => p.value === v)?.label ?? "";
  const pasarA = (v: string): CambioDePublico => (porBase
    ? conPublico(slide, v, variables, baseActiva, filas)
    : { payload: conRespuesta(slide, { variable: respuesta?.variable ?? "", codigo: v }), faltan: [] });
  const hechos = new Set(resumenes(slides).map((s) => (porBase ? publicoDeLamina(s, baseActiva) : (() => { const r = respuestaDelPublico(s); return r?.variable === respuesta?.variable ? r?.codigo : null; })())));
  const pendientes = publicos.filter((p) => p.value !== actual && !hechos.has(p.value));

  const cambiarPublico = (v: string) => {
    if (porBase) setElegido(v); else setRespuestaElegida({ variable: respuesta?.variable ?? "", codigo: v });
    if (!conPreguntas) return;
    const { payload: nuevo, faltan } = pasarA(v);
    // El título que nombra al público pasa a nombrar al nuevo; cualquier otro queda como lo escribió el analista.
    const titulo = tituloParaOtro(payload.titulo, nombreDe(actual), nombreDe(v));
    updateSlidePayload(slide.id, titulo ? { ...nuevo, titulo } : nuevo);
    toast.exito(`Público: ${nombreDe(v)}`, {
      detalle: faltan.length ? `Sin cambio: ${enLista(faltan.map((f) => lugar(f.slot).toLocaleLowerCase("es")))}. Su pregunta o su filtro no tiene par en ese público.` : undefined,
      accion: deshacer,
    });
  };

  const cambiarSepara = (ref: string | null) => {
    const v = buscarVariable(ref, variables, baseActiva);
    const nueva = v?.choices?.length ? { variable: v.name, codigo: v.choices[0].name } : null;
    setRespuestaElegida(nueva);
    if (conPreguntas) updateSlidePayload(slide.id, conRespuesta(slide, nueva, respuesta?.variable ?? null));
  };

  const poner = (slot: string, g: GraficadorRef | null) => setSlot(slide.id, slot, g && respuesta ? acotar(g, respuesta) : g);

  const elegirPregunta = (slot: string, ref: string | null) => {
    const actual = payload[slot] as GraficadorRef | null | undefined;
    if (!ref) { poner(slot, null); return; }
    const v = buscarVariable(ref, variables, baseActiva);
    const tipo = tipoDePregunta(ref, inventario ?? [], baseActiva);
    // El gráfico elegido se queda si puede dibujar la pregunta; si no, entra el de su tipo.
    if (actual?.graficador && !faltaParaPregunta(actual.graficador, tipo) && preguntaUnica(conPregunta(actual, graficadoresById[actual.graficador], ref), graficadoresById[actual.graficador]) === ref) {
      const { titulo: _titulo, ...args } = (actual.args ?? {}) as Record<string, unknown>;
      poner(slot, conPregunta({ ...actual, args }, graficadoresById[actual.graficador], ref));
      return;
    }
    const s = (v && sugerenciaDePregunta(v, tipo)) || { graficador: tipo ? formaDeFabrica(tipo, v?.choices?.length) : "p_barras_agrupadas", args: {}, motivo: "" };
    poner(slot, aplicarSugerencia({ graficador: s.graficador, args: {} }, ref, s, graficadoresById));
  };

  const agregarDemas = () => {
    const nuevas = pendientes.map((p) => { const cambio = pasarA(p.value); return { nombre: p.label, faltan: cambio.faltan, slide: laminaParaPublico(slide, cambio, { desde: nombreDe(actual), hacia: p.label }, nuevoIdLamina()) }; });
    transformarLaminas((ls) => insertarCopias(ls, slide.id, nuevas.map((n) => n.slide)));
    const conFalta = nuevas.filter((n) => n.faltan.length).map((n) => n.nombre);
    toast.exito(nuevas.length === 1 ? "1 lámina agregada" : `${formatoConteo(nuevas.length)} láminas agregadas`, {
      detalle: conFalta.length ? `Falta elegir algún gráfico en: ${enLista(conFalta)}` : enLista(nuevas.map((n) => n.nombre)),
      accion: deshacer,
    });
  };

  return (
    <div className="pulso-rp" data-qa="resumen-publico" data-qa-geometry-group="graficos/f6-resumen-publico" data-qa-geometry-contract="intrinsic">
      {!porBase && (
        <div className="pulso-f6-dato">
          <span className="pulso-f6-dato-rotulo">Pregunta que separa los públicos</span>
          <VariablePicker value={respuesta?.variable ?? null} onChange={cambiarSepara} filter={(t) => t.startsWith("select_one")} allowEmpty
            placeholder="Todo el estudio" tituloLista="Pregunta que separa los públicos" />
        </div>
      )}
      {publicos.length > 1 && (
        <div className="pulso-f6-dato">
          <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-publico`}>Público</label>
          <PulsoSelect id={`${id}-publico`} size="sm" value={actual ?? undefined} onValueChange={cambiarPublico} options={publicos} disabled={esperando} />
          {esperando && <span className="pulso-f6-dato-ayuda" role="status">Leyendo las preguntas equivalentes.</span>}
        </div>
      )}
      <ol className="pulso-rp-lista" aria-label="Preguntas de la lámina">
        {lugares.map((slot, i) => {
          const g = payload[slot] as GraficadorRef | null | undefined;
          const meta = g ? graficadoresById[g.graficador] : undefined;
          const ref = g ? preguntaUnica(g, meta) : null;
          const enunciado = buscarVariable(ref, variables, baseActiva)?.label ?? "";
          const nombre = g ? presentacionDeGrafico(g.graficador, (g.args ?? {}) as Record<string, unknown>)?.nombre ?? graficadorDisplayName(g.graficador, meta) : "";
          const donde = lugar(slot);
          return (
            <li key={slot} className="pulso-rp-item" data-lugar={slot}>
              <div className="pulso-rp-cabeza">
                <strong>{donde}</strong>
                {i > 0 && (
                  <PulsoButton variant="ghost" size="sm" disabled={!g && !payload[lugares[i - 1]]}
                    aria-label={`Intercambiar ${donde.toLocaleLowerCase("es")} con ${lugar(lugares[i - 1]).toLocaleLowerCase("es")}`}
                    title={`Intercambiar con ${lugar(lugares[i - 1]).toLocaleLowerCase("es")}`}
                    onClick={() => updateSlidePayload(slide.id, intercambiar(slide, slot, lugares[i - 1]))}>
                    <ArrowUp size={14} aria-hidden="true" />
                  </PulsoButton>
                )}
              </div>
              {/* Un gráfico de varias preguntas se edita en su panel. */}
              {(!g || ref || !preguntasEnSuPanel(g)) && (
                <VariablePicker value={ref} onChange={(v) => elegirPregunta(slot, v)} placeholder="Elegir la pregunta" soloBase={porBase ? base : null}
                  fuenteInicial={base ?? undefined} ocultarBase tituloLista={`Pregunta de ${donde.toLocaleLowerCase("es")}`} />
              )}
              {fuera[slot] && (
                <p className="pulso-f6-dato-ayuda is-aviso" role="note">
                  Pregunta de {nombreBase(fuera[slot])}, sin par en {nombreDe(base)}.
                </p>
              )}
              {g && (
                <>
                  <input className="pulso-f6-input" aria-label={`Título de ${donde.toLocaleLowerCase("es")}`} placeholder={enunciado || "Título del gráfico"}
                    value={typeof g.args?.titulo === "string" ? g.args.titulo : ""}
                    onChange={(e) => updateSlotArgs(slide.id, slot, { titulo: e.target.value })} />
                  <div className="pulso-rp-grafico">
                    <span className="pulso-f6-ranura-miniatura" aria-hidden="true"><GlifoGrafico tipo={g.graficador} /></span>
                    <span>{nombre}</span>
                    <PulsoButton variant="ghost" size="sm" onClick={() => onCambiarGrafico(i + 1)} aria-label={`Cambiar el gráfico de ${donde.toLocaleLowerCase("es")}`}>Cambiar</PulsoButton>
                    <PulsoButton variant="ghost" size="sm" data-ajustar-ranura={i + 1} onClick={() => onElegir(i + 1)} aria-label={`Ajustar el gráfico de ${donde.toLocaleLowerCase("es")}`}>Ajustar</PulsoButton>
                  </div>
                  <SugerenciaGrafico slide={slide} slot={slot} inventario={inventario} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      {publicos.length > 1 && conPreguntas && (pendientes.length ? (
        <PulsoButton variant="secondary" size="sm" className="pulso-rp-demas" disabled={esperando} title={esperando ? "Leyendo las preguntas equivalentes" : undefined} onClick={agregarDemas}>
          <CopyPlus size={14} aria-hidden="true" />
          {pendientes.length === 1 ? `Agregar la lámina de ${pendientes[0].label}` : `Agregar las láminas de los otros ${formatoConteo(pendientes.length)} públicos`}
        </PulsoButton>
      ) : <p className="pulso-f6-dato-ayuda" role="note">Todos los públicos tienen esta lámina.</p>)}
    </div>
  );
}

/** ¿Es un gráfico de varias preguntas? Trae su lista llena y no cabe en un selector de una. */
function preguntasEnSuPanel(g: GraficadorRef): boolean {
  const vars = (g.args as Record<string, unknown> | undefined)?.vars;
  return Array.isArray(vars) ? vars.length > 1 : !!vars && typeof vars === "object";
}

const SIN_FILAS: readonly EquivalenciaFila[] = [];

/** Las filas de la matriz de equivalencias entre públicos: `null` mientras se leen y vacía si el estudio no la tiene. */
function useEquivalencias(activo: boolean): readonly EquivalenciaFila[] | null {
  const [filas, setFilas] = useState<readonly EquivalenciaFila[] | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    getEquivalencias().then((e) => { if (vivo) setFilas(e.disponible ? e.filas ?? SIN_FILAS : SIN_FILAS); }, () => { if (vivo) setFilas(SIN_FILAS); });
    return () => { vivo = false; };
  }, [activo]);
  return filas;
}
