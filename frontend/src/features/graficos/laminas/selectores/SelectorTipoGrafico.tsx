// Panel «Tipo de gráfico» (`panel=tipo-grafico`; dirección F6 §4.4). La ranura que se llena la nombra el foco
// (`foco=<slide.id>:g2`). Izquierda, las familias; centro, los tipos de gráfico de la familia con su glifo y, si el tipo
// tiene variantes del catálogo, sus versiones en la misma tarjeta (ADR 0139, enmienda 2026-11-09); derecha, el detalle.
// Usar un gráfico conserva los argumentos compatibles del anterior (`compatibleGraficadorRef`) y, si la versión es una
// variante, escribe sus args fijos; volver a la base quita el estilo y la regla del resumen. Un tipo que no se puede usar aquí no se esconde: su tarjeta dice por qué en una línea.

import { BarChart3, MousePointer2 } from "../../../../vendor/lucide-react";
import { useId, useMemo, useRef } from "react";
import type { GraficadorRef, Slide } from "../../../../api/graficos";
import { toast } from "../../../../components/toasterStore";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { useSession } from "../../../../lib/SessionContext";
import { canInsertGraficador, graficadorAvailabilityLabel, graficadorDimensionsReady } from "../../GraficadorPicker";
import { compatibleGraficadorRef } from "../../GraficosLibrariesHost";
import { graficadorDisplayName } from "../../graficadorDisplay";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { esGraficadorRef } from "./cambioTipoLamina";
import { DetalleTipoGrafico } from "./DetalleTipoGrafico";
import { DialogoSelector } from "./DialogoSelector";
import { destinoAlCerrarEnDocumento } from "./focoAlCerrar";
import { nombreSlot } from "./etiquetas";
import { mensajeGraficoInsertado } from "./mensajeGraficoInsertado";
import { PANEL_TIPO_GRAFICO } from "./panelesSelectores";
import { useSelectoresUi } from "./selectoresStore";
import { TarjetaTipoGrafico } from "./TarjetaTipoGrafico";
import {
  encajeEnRanura, entradasDeFamilia, FAMILIAS_GRAFICO, familiaInicial, familiasVisibles, familiaVisible, salidaDe,
  type EntradaGrafico,
} from "./tiposGrafico";
import { esVersionDe, graficoDeVersion, versionMostrada } from "./versionesGrafico";
import { entradaDeGrafico, nombreConVersion, varianteGrafico } from "../../catalogoGraficos";
import { esTipoRetirado } from "../../retirados";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { useFormatoPulso, useFormatoVigente } from "../../formato/useFormatos";
import { useEjemploDelEstudio } from "../../formato/useEjemploDelEstudio";

type Props = {
  slide: Slide | null;
  posicion: number | null;
  /** Ranura del foco (1-based); sin ella, la primera de la lámina. */
  ranura: number | null;
  /** Cierra el panel en una sola navegación dejando el foco en la ranura. */
  cerrar: (posicion?: number, ranura?: number | null) => void;
};

export function SelectorTipoGrafico({ slide, posicion, ranura, cerrar }: Props) {
  const panel = usePanelDireccionable(PANEL_TIPO_GRAFICO);
  const { registry, graficadoresById, slidesById, loading, error } = useGraficosRegistry();
  const { state, sessionId } = useSession();
  const dimOk = graficadorDimensionsReady(state?.session_id, sessionId, state?.analitica_dim_ok);
  const ui = useSelectoresUi();
  const setSlot = usePlanStore((s) => s.setSlot);
  const undo = usePlanStore((s) => s.undo);
  const grupo = useId();
  const formato = useFormatoVigente();
  const pulso = useFormatoPulso();
  const ejemplo = useEjemploDelEstudio();
  const focoInicialRef = useRef<HTMLInputElement>(null);

  const slots = slide ? SLIDE_GRAF_SLOTS[slide.tipo] ?? [] : [];
  const k = ranura && ranura <= slots.length ? ranura : slots.length ? 1 : null;
  const slot = k ? slots[k - 1] : null;
  const valor = slide && slot ? (slide.payload as Record<string, unknown>)[slot] : undefined;
  const actual: GraficadorRef | null = esGraficadorRef(valor) ? valor : null;
  const metaActual = actual ? graficadoresById[actual.graficador] ?? { name: actual.graficador } : null;
  // ADR 0137: un tipo retirado no abre en su familia (puede haber desaparecido) y, al cambiarlo, sus datos no pasan.
  const actualRetirado = !!actual && esTipoRetirado(actual.graficador, registry);

  // La versión que la ranura ya es: su variante (contraste, aperturas, escala) o su graficador.
  const entradaActual = actual ? entradaDeGrafico(actual.graficador, actual.args ?? {}) : null;
  const porFamilia = useMemo(() => {
    const todos = registry?.graficadores ?? [];
    return new Map(FAMILIAS_GRAFICO.map((f) => [f.id, entradasDeFamilia(todos, f.id)]));
  }, [registry]);
  const familias = familiasVisibles(porFamilia, !!registry);
  const familia = familiaVisible(ui.familia ?? familiaInicial(actualRetirado ? null : metaActual, slot), familias);
  const lista = porFamilia.get(familia) ?? [];
  // `candidatoGrafico` guarda la versión elegida (el graficador o el id de la variante): su tarjeta es la candidata.
  const tarjetaDe = (version: string | null) => (version ? lista.find((e) => esVersionDe(version, e.id)) : undefined);
  const candidato: EntradaGrafico | null = tarjetaDe(ui.candidatoGrafico) ?? tarjetaDe(entradaActual) ?? lista[0] ?? null;
  const versionCandidata = candidato
    ? versionMostrada(candidato.id, tarjetaDe(ui.candidatoGrafico) ? ui.candidatoGrafico : null, entradaActual)
    : null;
  const versionDe = (e: EntradaGrafico): string =>
    versionMostrada(e.id, e.id === candidato?.id ? versionCandidata : null, entradaActual);

  // H6: en una lámina de varios gráficos la ranura se nombra por su lugar («espacio «Derecha»»), como en los avisos.
  const rotuloRanura = k && slot
    ? slots.length > 1 ? `espacio "${nombreSlot(slot, slide ? slidesById[slide.tipo] : undefined, slide ?? undefined)}"` : "gráfico"
    : "";
  // ADR 0139, ítem 6: el motivo en una línea; la tarjeta no se esconde ni se apaga en silencio.
  const bloqueoDe = ({ meta: g }: EntradaGrafico): string | null => {
    if (canInsertGraficador(g, dimOk)) {
      const encaje = encajeEnRanura(g.name, slot);
      return encaje.cabe ? null : encaje.corto ?? encaje.nota ?? "No va en este espacio";
    }
    return g.disabled_reason?.trim() || graficadorAvailabilityLabel(g, dimOk);
  };
  const nombreDe = (e: EntradaGrafico): string => graficadorDisplayName(e.meta.name, e.meta);
  // Ronda 19 (O3): «<tipo>, versión <versión>» para una variante, con el helper de la maqueta y el aviso; la base, su tipo.
  const nombreConSuVersion = (graficador: string, version: string | null): string => {
    const variante = varianteGrafico(version);
    const tipo = graficadorDisplayName(graficador, graficadoresById[graficador]);
    return variante ? nombreConVersion(variante, tipo) : tipo;
  };
  const nombreActual = actual ? nombreConSuVersion(actual.graficador, entradaActual) : "";

  const cerrarYOlvidar = () => {
    useSelectoresUi.getState().prepararGrafico();
    cerrar(posicion ?? undefined, k);
  };

  const aplicar = (e: EntradaGrafico | null, version: string | null) => {
    if (!e || !version || !slide || !slot || bloqueoDe(e) || version === entradaActual) return;
    const id = slide.id;
    const previo = actualRetirado ? null : actual;
    setSlot(id, slot, graficoDeVersion(version, compatibleGraficadorRef(e.meta, previo), previo));
    // Ronda 18: «Gráfico insertado: <tipo>, <versión>», sin el doble dos puntos de «Gráfico: <tipo>: <versión>».
    toast.exito(mensajeGraficoInsertado(nombreDe(e), varianteGrafico(version), slots.length > 1 ? rotuloRanura : ""), {
      detalle: actual
        ? `Reemplaza a ${nombreActual}; ${actualRetirado ? "sus datos no pasan al nuevo tipo" : "se conservan sus datos compatibles"}.`
        : undefined,
      accion: { label: "Deshacer", onSelect: () => undo() },
    });
    cerrarYOlvidar();
  };

  const sinRanura = !slide || !slot;
  const vacio = sinRanura
    ? "Esta lámina no lleva gráficos: otra composición se elige en Tipo de lámina."
    : loading && !registry ? "cargando"
    : error && !registry ? "No se pudo leer el catálogo de gráficos. Se puede cerrar y volver a intentar."
    : lista.length === 0 ? "Esta familia no tiene gráficos en este estudio."
    : null;

  return (
    <DialogoSelector
      abierto={panel.abierto}
      onCerrar={cerrarYOlvidar}
      panelProps={panel.props}
      auditReady="f6-selector-grafico"
      antetitulo={posicion && rotuloRanura && slots.length > 1 ? `Lámina ${posicion}, ${rotuloRanura}` : posicion ? `Lámina ${posicion}` : "Gráfico"}
      titulo="Tipo de gráfico"
      descripcion={actual
        ? actualRetirado
          ? `Hoy: ${nombreActual}, un tipo retirado. Al cambiarlo se empieza sin sus datos.`
          : `Hoy: ${nombreActual}. Al cambiarlo se conservan los datos que el nuevo entienda.`
        : "Cómo se dibuja la pregunta."}
      focoInicialRef={focoInicialRef}
      destinoAlCerrar={() => destinoAlCerrarEnDocumento(k)}
      pregunta={(
        <fieldset className="pulso-f6-opciones">
          <legend className="pulso-f6-selector-leyenda">Familia</legend>
          {familias.map((f) => {
            const n = porFamilia.get(f.id)?.length ?? 0;
            return (
              <label key={f.id} className="pulso-f6-opcion">
                <input
                  ref={f.id === familia ? focoInicialRef : undefined}
                  type="radio"
                  className="pulso-f6-radio-oculto"
                  name={`${grupo}-familia`}
                  value={f.id}
                  checked={f.id === familia}
                  onChange={() => ui.elegirFamilia(f.id)}
                />
                <strong>{f.label}</strong>
                <span className="pulso-f6-opcion-cuenta">{n}</span>
                <span>{f.descripcion}</span>
              </label>
            );
          })}
        </fieldset>
      )}
      galeria={(
        <section aria-labelledby={`${grupo}-galeria`}>
          <div className="pulso-f6-galeria-cabeza">
            <h3 id={`${grupo}-galeria`}>{FAMILIAS_GRAFICO.find((f) => f.id === familia)?.label}</h3>
            <span>{formatoConteo(lista.length)} {lista.length === 1 ? "gráfico" : "gráficos"}</span>
          </div>
          {vacio ? (
            loading && !registry
              ? <CargaDeBloque label="Cargando los gráficos del estudio…" />
              : <EstadoVacio icono={<BarChart3 size={16} aria-hidden="true" />} titulo={vacio} />
          ) : (
            <ul
              className="pulso-f6-tarjetas is-graficos"
              role="radiogroup"
              aria-labelledby={`${grupo}-galeria`}
              data-qa-geometry-group="graficos/f6-selector-grafico-tarjetas"
              data-qa-geometry-contract="equal"
              data-qa-geometry-capacity="owned"
            >
              {lista.map((e) => (
                <li key={e.id} data-qa-geometry-member>
                  <TarjetaTipoGrafico
                    nombreGrupo={`${grupo}-grafico`}
                    tipo={e.meta.name}
                    nombre={nombreDe(e)}
                    descripcion={e.descripcion}
                    salida={salidaDe(e.meta.name)}
                    bloqueo={bloqueoDe(e)}
                    elegida={e.id === candidato?.id}
                    actual={e.id === actual?.graficador}
                    versiones={e.versiones}
                    version={versionDe(e)}
                    versionActual={e.id === actual?.graficador ? entradaActual : null}
                    onElegirVersion={(v) => ui.elegirGrafico(v)}
                    onElegir={() => ui.elegirGrafico(versionDe(e))}
                    onAplicar={() => { if (e.id !== candidato?.id) ui.elegirGrafico(versionDe(e)); else aplicar(e, versionCandidata); }}
                    formato={formato}
                    pulso={pulso}
                    ejemplo={ejemplo}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      detalle={candidato && !sinRanura ? (
        <DetalleTipoGrafico
          meta={candidato.meta}
          nombre={nombreDe(candidato)}
          descripcion={varianteGrafico(versionCandidata)?.descripcion ?? candidato.descripcion}
          version={candidato.versiones.find((v) => v.id === versionCandidata)?.nombre ?? null}
          ranura={rotuloRanura && slots.length > 1 ? `el ${rotuloRanura}` : "este espacio"}
          encaje={encajeEnRanura(candidato.meta.name, slot)}
          bloqueo={canInsertGraficador(candidato.meta, dimOk) ? null : bloqueoDe(candidato)}
          esActual={versionCandidata === entradaActual}
          onAplicar={() => aplicar(candidato, versionCandidata)}
          formato={formato}
          pulso={pulso}
          ejemplo={ejemplo}
        />
      ) : (
        <EstadoVacio
          icono={<MousePointer2 size={16} aria-hidden="true" />}
          titulo={sinRanura ? "Sin espacio de gráfico" : "Sin gráfico seleccionado"}
        />
      )}
    />
  );
}
