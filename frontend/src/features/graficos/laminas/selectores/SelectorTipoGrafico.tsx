// Panel "Tipo de gráfico" (`panel=tipo-grafico`; dirección F6 §4.4). La ranura que se llena la nombra el foco
// (`foco=<slide.id>:g2`). Revamp de Gráficos (G7 y G15, 19-12): arriba a la izquierda, la pregunta; al elegirla, el
// gráfico toma la forma de fábrica de su tipo. Debajo, las familias por forma; al centro, una tarjeta por forma con sus
// versiones (graficadores y variantes, ADR 0139); a la derecha, el detalle. Una forma que la pregunta no admite, o que no
// se puede usar aquí, no se esconde: su tarjeta dice lo que le falta. Usar un gráfico conserva los argumentos compatibles
// del anterior (`compatibleGraficadorRef`) y escribe la pregunta donde la lee el graficador.

import { BarChart3, MousePointer2 } from "../../../../vendor/lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import type { GraficadorMetadata, GraficadorRef, Slide } from "../../../../api/graficos";
import { toast } from "../../../../components/toasterStore";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { useSession } from "../../../../lib/SessionContext";
import { canInsertGraficador, graficadorAvailabilityLabel, graficadorDimensionsReady } from "../../GraficadorPicker";
import { compatibleGraficadorRef } from "../../GraficosLibrariesHost";
import { graficadorDisplayName } from "../../graficadorDisplay";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { esGraficadorRef } from "./cambioTipoLamina";
import { esSoloDeIndicadores } from "../../indicadoresEnLamina";
import { faltaPregunta } from "../faltaLamina";
import { DetalleTipoGrafico } from "./DetalleTipoGrafico";
import { DialogoSelector } from "./DialogoSelector";
import { destinoAlCerrarEnDocumento } from "./focoAlCerrar";
import { nombreSlot } from "./etiquetas";
import { mensajeGraficoInsertado } from "./mensajeGraficoInsertado";
import { PANEL_TIPO_GRAFICO } from "./panelesSelectores";
import { useSelectoresUi } from "./selectoresStore";
import { TarjetaTipoGrafico } from "./TarjetaTipoGrafico";
import {
  encajeEnRanura, entradasDeFamilia, entradaTieneVersion, FAMILIAS_GRAFICO, familiaDe, familiaInicial, familiasVisibles,
  familiaVisible, graficadorDeVersion, nombreEnCatalogo, salidaDe, versionDeEntrada, versionEnControl, type EntradaGrafico,
} from "./tiposGrafico";
import { graficoDeVersion } from "./versionesGrafico";
import { argDePregunta, conPregunta, faltaParaPregunta, formaDeFabrica, formasQueAdmiten, NOMBRE_TIPO_PREGUNTA, preguntaQueCambia, tipoDePregunta } from "./preguntaPrimero";
import { rotuloSugerencia, sugerenciaPara } from "./graficoSugerido";
import { useInventarioSelector } from "./useInventarioSelector";
import VariablePicker from "../../VariablePicker";
import "./preguntaPrimero.css";
import { useVariables } from "../../useVariables";
import { useGraficosReportScope } from "../../reportScope";
import { entradaDeGrafico, nombreConVersion, nombreDeEntrada, varianteGrafico } from "../../catalogoGraficos";
import { esTipoRetirado } from "../../retirados";
import { PulsoButton } from "../../../../components/PulsoButton";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { useFormatoPulso, useFormatoVigente } from "../../formato/useFormatos";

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

  // G7: la pregunta primero. La de la ranura si ya tiene una; si se eligió otra en el panel, esa.
  const scope = useGraficosReportScope(useLocation().search);
  useInventarioSelector(panel.abierto, scope);
  const { baseActiva } = useVariables();
  const inventario = ui.inventario.estado === "listo" ? ui.inventario.publicos : [];
  const preguntaActual = useMemo(() => {
    const arg = argDePregunta(metaActual, actual?.args);
    const v = arg && actual ? (actual.args ?? {})[arg.nombre] : undefined;
    const ref = Array.isArray(v) ? v[0] : v;
    return typeof ref === "string" && ref ? ref : null;
  }, [actual, metaActual]);
  const pregunta = ui.preguntaGrafico ?? preguntaActual;
  const tipoPregunta = tipoDePregunta(pregunta, inventario, baseActiva);

  const porFamilia = useMemo(() => {
    const todos = registry?.graficadores ?? [];
    return new Map(FAMILIAS_GRAFICO.map((f) => [f.id, entradasDeFamilia(todos, f.id)]));
  }, [registry]);
  const familias = familiasVisibles(porFamilia, !!registry);
  const familia = familiaVisible(ui.familia ?? familiaInicial(actualRetirado ? null : metaActual, slot), familias);
  const lista = porFamilia.get(familia) ?? [];
  // Solo recomienda: la elección sigue siendo del analista.
  const sugerencia = useMemo(() => sugerenciaPara(actualRetirado ? null : actual), [actual, actualRetirado]);
  const sugeridas = (sugerencia?.entradas ?? []).flatMap((id) =>
    [...porFamilia].flatMap(([f, entradas]) => entradas.filter((e) => entradaTieneVersion(e, id)).map((e) => ({ id, familia: f, entrada: e }))));

  // H6: en una lámina de varios gráficos la ranura se nombra por su lugar («espacio «Derecha»»), como en los avisos.
  const rotuloRanura = k && slot
    ? slots.length > 1 ? `espacio "${nombreSlot(slot, slide ? slidesById[slide.tipo] : undefined, slide ?? undefined)}"` : "gráfico"
    : "";
  const metaDeGraficador = (g: string, e: EntradaGrafico) => graficadoresById[g] ?? (g === e.meta.name ? e.meta : { ...e.meta, name: g });
  // ADR 0139, ítem 6: el motivo en una línea; la tarjeta no se esconde ni se apaga en silencio. G7: lo que le falta para
  // dibujar la pregunta elegida ("Pide una pregunta de escala").
  const bloqueoDeMeta = (g: GraficadorMetadata): string | null => {
    if (!canInsertGraficador(g, dimOk)) return g.disabled_reason?.trim() || graficadorAvailabilityLabel(g, dimOk);
    const encaje = encajeEnRanura(g.name, slot);
    if (!encaje.cabe) return encaje.corto ?? encaje.nota ?? "No va en este espacio";
    return faltaParaPregunta(g.name, tipoPregunta);
  };
  // Sin pregunta la lámina saldría en blanco: el botón espera a que haya una. Los datos que la ranura ya trae valen.
  // Los indicadores no están en la lista de preguntas: se agregan en la lámina.
  const esperaPregunta = (g: GraficadorMetadata): string | null =>
    !esSoloDeIndicadores(g.name) && faltaPregunta({ graficador: g.name, args: pregunta ? { var: pregunta } : actual?.args ?? {} }, g) ? "Primero se elige la pregunta" : null;
  // La versión que cada tarjeta muestra: la elegida, la actual de la ranura o, con una pregunta, la primera que la admite.
  const versionDe = (e: EntradaGrafico): string => {
    const v = versionDeEntrada(e, ui.candidatoGrafico, entradaActual);
    // "Barras" con una pregunta de varias respuestas entra con el dibujo de los ajustes que la admite (la lista ordenada).
    if (v === e.meta.name && bloqueoDeMeta(e.meta)) {
      const otro = e.graficadores.find((g) => !e.versiones.some((x) => x.graficador === g) && !bloqueoDeMeta(metaDeGraficador(g, e)));
      if (otro && e.versiones.length) return otro;
    }
    if (entradaTieneVersion(e, ui.candidatoGrafico) || entradaTieneVersion(e, entradaActual) || !e.versiones.length) return v;
    const admitida = e.versiones.find((x) => !bloqueoDeMeta(metaDeGraficador(x.graficador, e)));
    return admitida?.id ?? v;
  };
  const metaDe = (e: EntradaGrafico, version: string): GraficadorMetadata => metaDeGraficador(graficadorDeVersion(e, version), e);
  const candidato: EntradaGrafico | null = lista.find((e) => entradaTieneVersion(e, ui.candidatoGrafico))
    ?? lista.find((e) => entradaTieneVersion(e, entradaActual)) ?? lista[0] ?? null;
  const versionCandidata = candidato ? versionDe(candidato) : null;
  const metaCandidata = candidato && versionCandidata ? metaDe(candidato, versionCandidata) : null;
  const esDeLaRanura = (e: EntradaGrafico) => !!actual && (entradaTieneVersion(e, entradaActual) || e.graficadores.includes(actual.graficador));

  // El nombre que se lee en la cabecera y en el aviso es el del catálogo (forma y versión), el mismo de las tarjetas.
  const nombreDe = (g: GraficadorMetadata): string => nombreEnCatalogo(g.name) ?? graficadorDisplayName(g.name, g);
  // Ronda 19 (O3): «<tipo>, versión <versión>» para una variante, con el helper de la maqueta y el aviso; la base, su tipo.
  const nombreConSuVersion = (graficador: string, version: string | null): string => {
    const variante = varianteGrafico(version);
    const tipo = nombreEnCatalogo(graficador) ?? graficadorDisplayName(graficador, graficadoresById[graficador]);
    return variante ? nombreConVersion(variante, tipo) : tipo;
  };
  const nombreActual = actual ? nombreConSuVersion(actual.graficador, entradaActual) : "";

  // Elegir la pregunta lleva a la forma de fábrica de su tipo (y a su familia), si el registro la ofrece.
  const elegirPregunta = (ref: string | null) => {
    const tipo = tipoDePregunta(ref, inventario, baseActiva);
    const disponibles = new Set((registry?.graficadores ?? []).map((g) => g.name));
    const fabrica = tipo ? formaDeFabrica(tipo, undefined, disponibles) : null;
    const meta = fabrica ? graficadoresById[fabrica] : undefined;
    ui.elegirPreguntaGrafico(ref, meta ? familiaDe(meta) : null, meta ? fabrica : null);
  };
  // La galería es continua: elegir una familia lleva a su sección y elegir una tarjeta marca su familia sin mover nada.
  const secciones = useRef(new Map<string, HTMLElement>());
  const eligioTarjeta = useRef(false);
  const abierto = panel.abierto;
  const irAFamilia = useCallback((id: string) => {
    const seccion = secciones.current.get(id);
    const columna = seccion?.closest<HTMLElement>(".pulso-f6-selector-col");
    if (!seccion || !columna) return;
    const relleno = parseFloat(getComputedStyle(columna).paddingTop) || 0;
    columna.scrollTop += seccion.getBoundingClientRect().top - columna.getBoundingClientRect().top - relleno;
  }, []);
  useEffect(() => {
    if (!abierto) return;
    if (eligioTarjeta.current) { eligioTarjeta.current = false; return; }
    // En el cuadro siguiente: al abrir, el diálogo todavía no tiene medidas cuando corre este efecto.
    const cuadro = requestAnimationFrame(() => irAFamilia(familia));
    return () => cancelAnimationFrame(cuadro);
  }, [abierto, familia, irAFamilia]);
  const elegirTarjeta = (version: string, f: typeof familia) => {
    eligioTarjeta.current = f !== familia;
    ui.elegirGrafico(version, f);
  };
  const cuerpoDelDialogo = useRef<HTMLDivElement>(null);
  const portalEn = useCallback(() => cuerpoDelDialogo.current?.closest<HTMLElement>(".pulso-f6-selector") ?? null, []);

  const cerrarYOlvidar = () => {
    useSelectoresUi.getState().prepararGrafico();
    cerrar(posicion ?? undefined, k);
  };

  const aplicar = (e: EntradaGrafico | null, version: string | null) => {
    if (!e || !version || !slide || !slot) return;
    const meta = metaDe(e, version);
    // Misma versión y misma pregunta: no hay nada que aplicar.
    const nuevaPregunta = preguntaQueCambia(ui.preguntaGrafico, preguntaActual);
    if (bloqueoDeMeta(meta) || esperaPregunta(meta) || (version === entradaActual && !nuevaPregunta)) return;
    const id = slide.id;
    const previo = actualRetirado ? null : actual;
    const grafico = graficoDeVersion(version, compatibleGraficadorRef(meta, previo), previo);
    // La pregunta (la elegida o la de la ranura) se escribe donde la lee la forma nueva: `var` y `vars` no se copian
    // por nombre entre sí. Una lista que ya la trae queda entera.
    const aEscribir = ui.preguntaGrafico ?? preguntaActual;
    setSlot(id, slot, aEscribir ? conPregunta(grafico, meta, aEscribir) : grafico);
    // Ronda 18: «Gráfico insertado: <tipo>, <versión>», sin el doble dos puntos de «Gráfico: <tipo>: <versión>».
    toast.exito(mensajeGraficoInsertado(nombreDe(meta), varianteGrafico(version), slots.length > 1 ? rotuloRanura : ""), {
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
    : lista.length === 0 ? "Esta forma no tiene gráficos en este estudio."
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
        <div ref={cuerpoDelDialogo} className="pulso-f6-pregunta-primero">
        {!sinRanura && (
          <div className="pulso-f6-pregunta-elegir">
            <span className="pulso-f6-selector-leyenda" id={`${grupo}-pregunta`}>Pregunta</span>
            <VariablePicker
              value={pregunta}
              onChange={elegirPregunta}
              placeholder="Elegir la pregunta"
              tituloLista="Elegir la pregunta"
              portalEn={portalEn}
            />
            {tipoPregunta && <small className="pulso-f6-pregunta-tipo">{NOMBRE_TIPO_PREGUNTA[tipoPregunta]}</small>}
            {sugerencia && sugeridas.length > 0 && (
              <div className="pulso-f6-tipos-sugeridos" role="group" aria-labelledby={`${grupo}-sugerencia`}>
                <small className="pulso-f6-pregunta-tipo" id={`${grupo}-sugerencia`}>{rotuloSugerencia(sugerencia)}</small>
                {sugeridas.map((s) => (
                  <PulsoButton key={s.id} variant="secondary" size="sm" onClick={() => ui.elegirGrafico(s.id, s.familia)}>{nombreDeEntrada(s.id)}</PulsoButton>
                ))}
              </div>
            )}
          </div>
        )}
        <fieldset className="pulso-f6-opciones">
          <legend className="pulso-f6-selector-leyenda">Familia</legend>
          {familias.map((f) => {
            const entradas = porFamilia.get(f.id) ?? [];
            const n = entradas.length;
            // Con una pregunta elegida, la cuenta dice cuántas formas la dibujan; la familia sin ninguna se ve apagada,
            // no se esconde (G6), y se puede abrir para ver qué pide cada forma.
            const admiten = formasQueAdmiten(entradas, tipoPregunta);
            const sinAdmitir = !!tipoPregunta && admiten === 0;
            return (
              <label key={f.id} className={`pulso-f6-opcion${sinAdmitir ? " is-apagada" : ""}`}>
                <input
                  ref={f.id === familia ? focoInicialRef : undefined}
                  type="radio"
                  className="pulso-f6-radio-oculto"
                  name={`${grupo}-familia`}
                  value={f.id}
                  checked={f.id === familia}
                  onChange={() => ui.elegirFamilia(f.id)}
                  onClick={() => { if (f.id === familia) irAFamilia(f.id); }}
                />
                <strong>{f.label}</strong>
                <span className="pulso-f6-opcion-cuenta" title={tipoPregunta ? `${admiten} de ${n} dibujan esta pregunta` : undefined}>
                  {tipoPregunta ? `${admiten} de ${n}` : n}
                </span>
                <span>{sinAdmitir ? "Ninguna dibuja esta pregunta." : f.descripcion}</span>
              </label>
            );
          })}
        </fieldset>
        </div>
      )}
      galeria={vacio && (sinRanura || !registry) ? (
        loading && !registry && !sinRanura
          ? <CargaDeBloque label="Cargando los gráficos del estudio" />
          : <EstadoVacio icono={<BarChart3 size={16} aria-hidden="true" />} titulo={vacio} />
      ) : (
        <div className="pulso-f6-galeria-continua" role="radiogroup" aria-label="Tipo de gráfico">
          {familias.map((f) => {
            const entradas = porFamilia.get(f.id) ?? [];
            return (
              <section key={f.id} aria-labelledby={`${grupo}-galeria-${f.id}`} data-familia-grafico={f.id}
                ref={(nodo) => { if (nodo) secciones.current.set(f.id, nodo); else secciones.current.delete(f.id); }}>
                <div className="pulso-f6-galeria-cabeza">
                  <h3 id={`${grupo}-galeria-${f.id}`}>{f.label}</h3>
                </div>
                {entradas.length === 0 ? (
                  <EstadoVacio tamano="compacto" icono={<BarChart3 size={16} aria-hidden="true" />} titulo="Esta forma no tiene gráficos en este estudio." />
                ) : (
                  <ul
                    className="pulso-f6-tarjetas is-graficos"
                    role="group"
                    aria-labelledby={`${grupo}-galeria-${f.id}`}
                    data-qa-geometry-group={`graficos/f6-selector-grafico-tarjetas-${f.id}`}
                    data-qa-geometry-contract="equal"
                    data-qa-geometry-capacity="owned"
                  >
                    {entradas.map((e) => {
                      const version = versionDe(e);
                      const meta = metaDe(e, version);
                      const deLaRanura = esDeLaRanura(e);
                      return (
                        <li key={e.id} data-qa-geometry-member>
                          <TarjetaTipoGrafico
                            nombreGrupo={`${grupo}-grafico`}
                            tipo={meta.name}
                            nombre={e.nombre}
                            descripcion={e.descripcion}
                            salida={salidaDe(meta.name)}
                            bloqueo={bloqueoDeMeta(meta)}
                            elegida={e.id === candidato?.id}
                            actual={deLaRanura}
                            sugerida={sugeridas.some((s) => s.entrada.id === e.id)}
                            versiones={e.versiones}
                            version={versionEnControl(e, version)}
                            versionActual={deLaRanura && entradaActual ? versionEnControl(e, entradaActual) : null}
                            onElegirVersion={(v) => elegirTarjeta(v, f.id)}
                            onElegir={() => elegirTarjeta(version, f.id)}
                            onAplicar={() => { if (e.id !== candidato?.id) elegirTarjeta(version, f.id); else aplicar(e, versionCandidata); }}
                            formato={formato}
                            pulso={pulso}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      detalle={candidato && metaCandidata && !sinRanura ? (
        <DetalleTipoGrafico
          meta={metaCandidata}
          nombre={candidato.nombre}
          descripcion={varianteGrafico(versionCandidata)?.descripcion ?? candidato.descripcion}
          version={candidato.versiones.find((v) => v.id === versionEnControl(candidato, versionCandidata ?? ""))?.nombre ?? null}
          ranura={rotuloRanura && slots.length > 1 ? `el ${rotuloRanura}` : "este espacio"}
          encaje={encajeEnRanura(metaCandidata.name, slot)}
          bloqueo={encajeEnRanura(metaCandidata.name, slot).cabe ? bloqueoDeMeta(metaCandidata) ?? esperaPregunta(metaCandidata) : null}
          esActual={versionCandidata === entradaActual && (!pregunta || pregunta === preguntaActual)}
          onAplicar={() => aplicar(candidato, versionCandidata)}
          formato={formato}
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
