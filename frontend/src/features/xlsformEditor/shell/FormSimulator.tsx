// =============================================================================
// shell/FormSimulator.tsx — "Probar formulario": vista previa interactiva
// =============================================================================
// Pestaña «Probar» donde el usuario llena el formulario como encuestado
// real, sección por sección (estilo KoboToolbox). Respeta la lógica de
// visibilidad (`relevant`) evaluándola en vivo contra las respuestas con el
// evaluador de logic/evaluate.ts; las expresiones que el evaluador no cubre
// se tratan como visibles y se marcan con el badge "lógica avanzada".
//
// Estado 100% interno (sin persistencia): respuestas por `name` de variable.
// Una pestaña no se cierra (ítem 50): sin «Volver» ni «Cerrar». La única salida
// al Constructor es el lápiz «Editar en Constructor» de cada pregunta.
// =============================================================================

import { esMetadato } from "../kit/tiposPregunta";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  Check,
  ChevronDown,
  CirclePlay,
  GitBranch,
  Pencil,
  QrCode,
  RotateCcw,
  Wand2,
} from "lucide-react";
import type {
  BuilderNode,
  BuilderStructure,
  ChoiceItem,
  XlsformEditorWorkbook,
} from "../types";
import { buildCatalogs } from "../parsing/buildIndex";
import { slug, typeLabel } from "../parsing/parseType";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { iconForType } from "../helpers/icons";
import { paletteForType } from "../helpers/paletteForType";
import { TechTerm } from "../helpers/TechTerm";
import { evaluateRelevance } from "../logic";
import { appearanceTokens, rangeParamsForNode } from "../canvas/previewInputs";
import { TablaDeLoMarcado } from "../ordenTabla/TablaDeLoMarcado";
import "../styles/xf-simulator.css";
import { AccesosPaneles, RecorridoPrueba, RespuestasPrueba, type PanelPrueba } from "./simulador/PanelesPrueba";
import { numerosDePreguntas } from "../canvas/ficha/modeloFicha";
import { calculosDados, respuestasDadas, seccionesDelRecorrido } from "./simulador/modeloRecorrido";
import { avisoDeBloqueo, bloqueosDePagina, esObligatoria, pendientesParaFinalizar, restriccionIncumplida, type Pendiente } from "./simulador/modeloFinalizar";
import { PieDePrueba } from "./simulador/PieDePrueba";
import { FaltantesPrueba, PruebaFinalizada } from "./simulador/FinalizarPrueba";
import { calcularValores, semillaNueva } from "./simulador/calculosPrueba";
import { respuestasDePruebaCsv } from "./simulador/respuestasCsv";
import { descargarLocal } from "../../../components/entregables/entregaArchivo";
import { activasParaRuta, claveConteo, claveInstancia, contextoDePrueba, cuantasInstancias, exteriorActivo, instanciaActiva, repeticionDeSeccion, rutaActiva, rutasDe, tieneConteoFijo, vistaActiva, vistaDeRuta } from "./simulador/repeticionesPrueba";
import { pasoDeVuelta, rotuloDeVuelta, seccionVisibleEn, sinRespuestasDeVuelta } from "./simulador/recorridoInstancias";
import { opcionesEnOrden } from "./simulador/ordenAlAzar";
import { grillasDelFormulario, notasQueIntroducenGrilla, tituloSinRotulo } from "./simulador/modeloGrilla";
import { GrillaPrueba } from "./simulador/GrillaPrueba";
import { CLASE_DISPOSICION, disposicionOpciones } from "./simulador/disposicionOpciones";
import { RangoPrueba } from "./simulador/RangoPrueba";
import { aparienciaFecha, avisoObligatoria, esSoloLectura, respuestasPorDefecto } from "./simulador/columnasPrueba";
import { CifraConMiles, FechaParcial, MultipleDesplegable } from "./simulador/ControlesColumnas";
import { filtrosDeListado, listasConListados } from "./simulador/opcionesDeListado";
import { filtrosDePrueba, filtrosSinAplicar, opcionesVisiblesEnPrueba, podarRespuestas } from "./simulador/opcionesFiltradas";
import { esNotaSinTexto, pistaLegible, textoPreguntaPlano, type LectorReferencias } from "../helpers/markdownPregunta";
import { TextoPregunta } from "../helpers/markdownTexto";
import { stripMarkdown } from "../helpers/markdown";
import { CabeceraDePestana } from "./CabeceraDePestana";
import { useResponderSeccion } from "./simulador/useResponderSeccion";
import { opcionesQueAbren } from "./simulador/respuestaDeEjemplo";
import { IrAlConstructor } from "./IrAlConstructor";

export type FormSimulatorProps = {
  workbook: XlsformEditorWorkbook;
  structure: BuilderStructure | null;
  /** «Editar en Constructor» del lápiz de cada pregunta: la única salida al Constructor. */
  onEditRow?: (rowIndex: number) => void;
  /** Pregunta que se abre a la vista (el `foco` de la dirección, como lo pide «Abrir en Probar» de Filtros). */
  pregunta?: string | null;
  /** Sin preguntas, el vacío lleva al Constructor (F17 de la auditoría). */
  onIrAlConstructor?: () => void;
};

// -----------------------------------------------------------------------------
// Modelo interno
// -----------------------------------------------------------------------------

type SimValue = string | string[];

type VisState = { visible: boolean; advanced: boolean };

type SimPage = {
  id: string;
  title: string;
  kind: "root" | "section" | "repeat";
  nodes: BuilderNode[];
  order: number;
};

/** Tipos auto-capturados que el encuestado nunca ve. */
const esAutomatico = (b: string) => esMetadato(b) || b === "hidden";

/** Tipos con control editable en el simulador. */
const ANSWERABLE_BASES = new Set([
  "select_one",
  "select_multiple",
  "integer",
  "decimal",
  "text",
  "date",
  "time",
  "datetime",
  "acknowledge",
  "range",
  "rank",
  "barcode",
]);

function isRenderable(node: BuilderNode): boolean {
  if (node.kind !== "question" && node.kind !== "note") return false;
  // Una nota sin texto (la imagen del logo) no es algo que la persona lea: no se pinta como tarjeta.
  return !esAutomatico(node.typeInfo.base) && !esNotaSinTexto(node);
}

function hasAnswer(value: SimValue | undefined): boolean {
  if (value == null) return false;
  return Array.isArray(value) ? value.length > 0 : value.trim() !== "";
}

function readFormTitle(workbook: XlsformEditorWorkbook): string {
  const idx = workbook.settings.columns.indexOf("form_title");
  if (idx < 0) return "";
  return (workbook.settings.rows[0]?.[idx] ?? "").trim();
}

const ALWAYS_VISIBLE: VisState = { visible: true, advanced: false };

/** Rótulo de la sección que contiene a un grupo sin rótulo (una batería), si lo tiene. */
function rotuloDe(structure: BuilderStructure, parentId: string | null): string | null {
  const padre = parentId ? structure.sections.get(parentId) : undefined;
  return padre && padre.kind !== "root" && stripMarkdown(padre.label ?? "").trim() ? padre.label : null;
}

// -----------------------------------------------------------------------------
// Componente principal
// -----------------------------------------------------------------------------

export function FormSimulator({
  workbook,
  structure,
  onEditRow,
  pregunta = null,
  onIrAlConstructor,
}: FormSimulatorProps) {
  const [answers, setAnswers] = useState<Record<string, SimValue>>({});
  // El sorteo de `once(random())` vale lo que dura la prueba; «Reiniciar» pide otra semilla.
  const [semilla, setSemilla] = useState(semillaNueva);
  // Repeticiones: instancias agregadas a mano (las que no tienen repeat_count) y la instancia que se mira en cada una.
  const [agregadas, setAgregadas] = useState<Record<string, number>>({});
  const [activas, setActivas] = useState<Record<string, number>>({});
  const [pageIdx, setPageIdx] = useState(0);
  // E8: intentar finalizar marca las pendientes; con todo en regla la prueba queda finalizada.
  const [intentoFinalizar, setIntentoFinalizar] = useState(false);
  const [finalizada, setFinalizada] = useState(false);
  // Hoja (página y vuelta) donde se intentó seguir con algo pendiente: ahí se marcan sus preguntas y se dice por qué.
  const [intentoEn, setIntentoEn] = useState<string | null>(null);
  // Bajo 1180 px el recorrido y las respuestas se abren sobre la hoja, de a uno.
  const [panelAbierto, setPanelAbierto] = useState<PanelPrueba | null>(null);
  const hoja = useRef<HTMLDivElement>(null);


  const formTitle = useMemo(() => readFormTitle(workbook), [workbook]);

  const choicesByList = useMemo(() => {
    const map = new Map<string, ChoiceItem[]>();
    buildCatalogs(workbook.choices).forEach((catalog) => {
      map.set(catalog.listName, catalog.items);
    });
    return map;
  }, [workbook]);

  // Respuestas más el valor de cada `calculate` (también por instancia de cada repetición): lo que leen las
  // condiciones y las referencias `${x}`, con cada repetición en su instancia activa.
  const nodoDe = useMemo(() => new Map((structure?.outline ?? []).map((n) => [n.name, n])), [structure]);
  // Las preguntas con `default` empiezan con esa respuesta hasta que se cambie.
  const porDefecto = useMemo(() => respuestasPorDefecto(structure), [structure]);
  const conDefecto = useMemo(() => ({ ...porDefecto, ...answers }), [porDefecto, answers]);
  const ctx = useMemo(() => contextoDePrueba(structure, conDefecto, semilla, (pregunta, valor) => {
    const lista = nodoDe.get(pregunta)?.typeInfo.listName;
    const op = lista ? choicesByList.get(lista)?.find((o) => o.name === valor) : undefined;
    return op ? stripMarkdown(op.label || op.name) : undefined;
  }, agregadas, calcularValores), [structure, conDefecto, semilla, nodoDe, choicesByList, agregadas]);
  const contexto = useMemo(() => vistaActiva(ctx, activas) as Record<string, SimValue>, [ctx, activas]);
  // `select_one ${nombre}`: las opciones son las respuestas dadas en el listado.
  const opcionesPorLista = useMemo(() => listasConListados(choicesByList, (structure?.outline ?? []).map((n) => n.typeInfo.listName), ctx), [choicesByList, structure, ctx]);
  const repDeSeccion = useCallback((seccion: string) => {
    const id = structure ? repeticionDeSeccion(structure, seccion) : null;
    return id ? ctx.repeticiones.get(id) ?? null : null;
  }, [structure, ctx]);
  /** Para evaluar una condición de una sección o una pregunta: dentro de una repetición, en su instancia activa. */
  const prepararEn = useCallback((seccion: string) => {
    const rep = repDeSeccion(seccion);
    return rep ? ctx.preparar(rep.id, rutaActiva(ctx, rep, activas)) : ctx.preparar();
  }, [ctx, repDeSeccion, activas]);

  // Baterías table-list: se pintan como grilla y se llevan la nota que las presenta.
  const grillas = useMemo(
    () => (structure ? grillasDelFormulario(structure, (lista) => choicesByList.get(lista) ?? []) : new Map()),
    [structure, choicesByList],
  );

  // Filtros de opciones que se saben evaluar y las opciones que cada uno deja ver con las respuestas actuales.
  const filtros = useMemo(() => filtrosDePrueba(structure, workbook.choices), [structure, workbook]);
  // Las preguntas que eligen de un listado filtran sus vueltas (B11).
  const deListado = useMemo(() => filtrosDeListado(structure, ctx, contexto), [structure, ctx, contexto]);
  const opcionesFiltradas = useMemo(
    () => new Map([...opcionesVisiblesEnPrueba(filtros, workbook.choices, contexto), ...deListado.visibles]),
    [filtros, workbook, contexto, deListado],
  );
  const sinAplicar = useMemo(() => new Set([...filtrosSinAplicar(structure, opcionesFiltradas), ...deListado.sinAplicar]), [structure, opcionesFiltradas, deListado]);

  // Páginas: una por sección con contenido renderizable (root incluido).
  const pages = useMemo<SimPage[]>(() => {
    if (!structure) return [];
    const intros = notasQueIntroducenGrilla(grillas);
    const out: SimPage[] = [];
    Array.from(structure.sections.values()).forEach((meta) => {
      const nodes = structure.outline.filter(
        (node) => node.sectionId === meta.id && isRenderable(node) && !intros.has(node.rowIndex),
      );
      if (!nodes.length) return;
      out.push({
        id: meta.id,
        title:
          meta.kind === "root"
            ? formTitle || "Inicio"
            : stripMarkdown(meta.label ?? "").trim() && meta.label.trim() !== meta.name
              ? meta.label
              : tituloSinRotulo(rotuloDe(structure, meta.parentId), grillas.get(meta.id)?.intro ?? null),
        kind: meta.kind,
        nodes,
        order: meta.rowIndex ?? Math.min(...nodes.map((node) => node.rowIndex)),
      });
    });
    return out.sort((a, b) => a.order - b.order);
  }, [structure, formTitle, grillas]);

  // Visibilidad efectiva por sección: propia ∧ todos los ancestros.
  const sectionState = useMemo(() => {
    const map = new Map<string, VisState>();
    if (!structure) return map;
    const resolve = (id: string): VisState => {
      const cached = map.get(id);
      if (cached) return cached;
      const meta = structure.sections.get(id);
      if (!meta) {
        map.set(id, ALWAYS_VISIBLE);
        return ALWAYS_VISIBLE;
      }
      const parent = meta.parentId ? resolve(meta.parentId) : ALWAYS_VISIBLE;
      const node = meta.rowIndex != null ? structure.byRow.get(meta.rowIndex) : null;
      const own = node?.relevant
        ? evaluateRelevance(node.relevant, contexto, prepararEn(meta.parentId ?? meta.id))
        : ALWAYS_VISIBLE;
      // Una repetición sin instancias (repeat_count en 0) no se recorre.
      const repMeta = meta.kind === "repeat" ? ctx.repeticiones.get(meta.id) : undefined;
      const sinInstancias = !!repMeta && cuantasInstancias(ctx, repMeta, activas) === 0;
      const state: VisState = {
        visible: parent.visible && own.visible && !sinInstancias,
        advanced: parent.advanced || own.advanced,
      };
      map.set(id, state);
      return state;
    };
    Array.from(structure.sections.keys()).forEach((id) => resolve(id));
    return map;
  }, [structure, contexto, prepararEn, ctx, activas]);

  // Visibilidad efectiva por pregunta (sección ∧ relevant propio).
  const nodeState = useMemo(() => {
    const map = new Map<number, VisState>();
    if (!structure) return map;
    structure.outline.forEach((node) => {
      if (!isRenderable(node)) return;
      const section = sectionState.get(node.sectionId) ?? ALWAYS_VISIBLE;
      const own = node.relevant
        ? evaluateRelevance(node.relevant, contexto, prepararEn(node.sectionId))
        : ALWAYS_VISIBLE;
      map.set(node.rowIndex, {
        visible: section.visible && own.visible,
        advanced: own.advanced,
      });
    });
    return map;
  }, [structure, sectionState, contexto, prepararEn]);

  const visiblePages = useMemo(
    () =>
      pages.filter(
        (page) =>
          (sectionState.get(page.id)?.visible ?? true) &&
          page.nodes.some((node) => nodeState.get(node.rowIndex)?.visible),
      ),
    [pages, sectionState, nodeState],
  );

  const clampedIdx = Math.min(pageIdx, Math.max(visiblePages.length - 1, 0));
  const currentPage = visiblePages[clampedIdx] ?? null;

  const visibleQuestions = useMemo(
    () =>
      pages
        .flatMap((page) => page.nodes)
        .filter(
          (node) =>
            node.kind === "question" &&
            node.name !== "" &&
            ANSWERABLE_BASES.has(node.typeInfo.base) &&
            (nodeState.get(node.rowIndex)?.visible ?? false),
        ),
    [pages, nodeState],
  );
  // La cifra de Probar: preguntas que se muestran con las respuestas dadas, no las de la cabecera (una condicional
  // oculta no cuenta). El rótulo lo dice (mapa de módulos, 2026-12-10).
  const answeredCount = visibleQuestions.filter((node) =>
    hasAnswer(contexto[node.name]),
  ).length;

  const setAnswer = useCallback((name: string, value: SimValue) => {
    if (!name) return;
    // Dentro de una repetición la respuesta es de la instancia que se está mirando.
    const rep = nodoDe.get(name) ? repDeSeccion(nodoDe.get(name)!.sectionId) : null;
    const clave = rep ? claveInstancia(name, rutaActiva(ctx, rep, activas)) : name;
    // Una opción que su filtro deja de mostrar deja de estar marcada, como en la plataforma.
    setAnswers((prev) => podarRespuestas(filtros, workbook.choices, { ...prev, [clave]: value },
      (respuestas) => calcularValores(structure?.outline ?? [], respuestas, semilla)));
  }, [filtros, workbook, structure, semilla, nodoDe, repDeSeccion, ctx, activas]);

  // Al finalizar: las respuestas de la prueba en CSV, con los cálculos y una columna por vuelta de cada repetición.
  const descargarRespuestas = useCallback(() => {
    // Lo que la condición deja oculto sale en blanco, como en la exportación de la plataforma.
    const valores = { ...(ctx.valores as Record<string, SimValue>) };
    (structure?.outline ?? []).forEach((node) => {
      if (node.name && nodeState.get(node.rowIndex)?.visible === false) delete valores[node.name];
    });
    const csv = respuestasDePruebaCsv(structure?.outline ?? [], valores);
    descargarLocal(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${slug(formTitle, "formulario")}_respuestas_de_prueba.csv`);
  }, [structure, ctx, formTitle, nodeState]);

  // "Responder la sección": una respuesta de ejemplo para cada pregunta visible sin responder de la sección abierta.
  const pendienteDeEjemplo = useCallback((node: BuilderNode) =>
    node.kind === "question" && node.name !== "" && ANSWERABLE_BASES.has(node.typeInfo.base)
    && (nodeState.get(node.rowIndex)?.visible ?? false) && !hasAnswer(contexto[node.name]) && !esSoloLectura(node, contexto),
  [nodeState, contexto]);
  const condicionesDelFormulario = useMemo(() => (structure?.outline ?? []).map((n) => n.relevant).filter(Boolean), [structure]);
  const preferidasDeEjemplo = useCallback((node: BuilderNode) => opcionesQueAbren(node.name, condicionesDelFormulario), [condicionesDelFormulario]);
  const opcionesDeEjemplo = useCallback((node: BuilderNode) => {
    const visibles = opcionesFiltradas.get(node.rowIndex);
    // Las de un listado (`select_one ${nombre}`) son las respuestas dadas en él, como las pinta la tarjeta.
    return conOtro(opcionesPorLista.get(node.typeInfo.listName) ?? choicesByList.get(node.typeInfo.listName) ?? [], node.typeInfo.orOther)
      .filter((o) => !visibles || visibles.has(o.name)).map((o) => o.name);
  }, [opcionesFiltradas, opcionesPorLista, choicesByList]);

  const reset = useCallback(() => {
    setAnswers({});
    setAgregadas({});
    setActivas({});
    setSemilla(semillaNueva());
    setPageIdx(0);
    setIntentoFinalizar(false);
    setIntentoEn(null);
    setFinalizada(false);
  }, []);

  const handleEdit = onEditRow;


  // M1 (2026-10-17): recorrido y respuestas en las franjas que quedaban vacías a los lados de la hoja.
  const esRespondible = (node: BuilderNode) => node.kind === "question" && node.name !== "" && ANSWERABLE_BASES.has(node.typeInfo.base);
  const secciones = seccionesDelRecorrido(pages, visiblePages, currentPage?.id ?? null, esRespondible,
    (node) => nodeState.get(node.rowIndex)?.visible ?? false, contexto);
  const numeros = useMemo(() => numerosDePreguntas(structure), [structure]);
  const respondidas = respuestasDadas(pages, contexto, (lista) => choicesByList.get(lista) ?? [], (node) => String(numeros.get(node.rowIndex) ?? ""));
  const irAPreguntaEnPrueba = (name: string) => {
    const i = visiblePages.findIndex((page) => page.nodes.some((node) => node.name === name));
    if (i >= 0) irASeccion(i);
  };
  // «Abrir en Probar» llega con la pregunta en el `foco`: se abre su página una vez. Si una condición la oculta,
  // la prueba arranca desde el inicio y un aviso dice por qué no aparece, hasta que las respuestas la muestran.
  const preguntaAbierta = useRef<string | null>(null);
  const [focoOculto, setFocoOculto] = useState<string | null>(null);
  const focoVisible = focoOculto !== null && visiblePages.some((page) => page.nodes.some((node) => node.name === focoOculto
    && (nodeState.get(node.rowIndex)?.visible ?? true)));
  useEffect(() => {
    if (focoVisible) setFocoOculto(null);
  }, [focoVisible]);
  useEffect(() => {
    if (!pregunta) { preguntaAbierta.current = null; setFocoOculto(null); return; }
    if (preguntaAbierta.current === pregunta) return;
    preguntaAbierta.current = pregunta;
    setFocoOculto(null);
    const i = pages.findIndex((page) => page.nodes.some((node) => node.name === pregunta));
    const visible = i >= 0 ? visiblePages.indexOf(pages[i]!) : -1;
    const nodo = i >= 0 ? pages[i]!.nodes.find((node) => node.name === pregunta) : undefined;
    if (nodo && (visible < 0 || nodeState.get(nodo.rowIndex)?.visible === false)) {
      setFocoOculto(pregunta);
    }
    if (visible < 0) return;
    setPageIdx(visible);
    // Con la página montada, la tarjeta de la pregunta queda a la vista.
    window.requestAnimationFrame(() => {
      hoja.current?.ownerDocument.querySelector<HTMLElement>(`[data-pregunta-prueba="${CSS.escape(pregunta)}"]`)?.scrollIntoView({ block: "center" });
    });
  }, [pregunta, pages, visiblePages, nodeState]);

  // `${x}` se lee con la respuesta ya dada (la etiqueta de la opción) o, si aún no la hay, «[Etiqueta corta]».
  const lectorCon = useCallback((valores: Record<string, SimValue>): LectorReferencias => ({
    etiquetaDe: (name) => nodoDe.get(name)?.label,
    respuestaDe: (name) => {
      const v = valores[name];
      if (!hasAnswer(v)) return undefined;
      const lista = nodoDe.get(name)?.typeInfo.listName;
      const ops = lista ? choicesByList.get(lista) ?? [] : [];
      const etiqueta = (c: string) => stripMarkdown(ops.find((o) => o.name === c)?.label || c);
      return Array.isArray(v) ? v.map(etiqueta).join(", ") : ops.length ? etiqueta(v as string) : (v as string);
    },
  }), [nodoDe, choicesByList]);
  const lector = useMemo(() => lectorCon(contexto), [lectorCon, contexto]);

  // Repetición de la página actual: "Siguiente" recorre sus instancias antes de pasar a la sección que sigue.
  const repActual = currentPage ? repDeSeccion(currentPage.id) : null;
  const nActual = repActual ? cuantasInstancias(ctx, repActual, activas) : 0;
  const kActual = repActual ? instanciaActiva(ctx, repActual, activas) : 0;
  const rutaActual = repActual ? rutaActiva(ctx, repActual, activas) : "";
  // La vuelta activa y las agregadas de una repetición de adentro se guardan por vuelta de la de afuera.
  const claveActual = repActual ? claveConteo(repActual.id, exteriorActivo(ctx, repActual, activas)) : "";
  const repsDePaginas = visiblePages.map((p) => repDeSeccion(p.id));
  const paginasRep = repActual ? repsDePaginas.flatMap((r, i) => (r?.id === repActual.id ? [i] : [])) : [];
  const pasoSiguiente = pasoDeVuelta(1, clampedIdx, repActual, repsDePaginas, ctx, activas);
  const pasoAnterior = pasoDeVuelta(-1, clampedIdx, repActual, repsDePaginas, ctx, activas);
  const haySiguienteInstancia = !!pasoSiguiente;
  const hayAnteriorInstancia = !!pasoAnterior;
  const irAInstancia = (k: number, pagina: number) => {
    if (repActual) setActivas((prev) => ({ ...prev, [claveActual]: k }));
    setPageIdx(pagina);
  };
  // Lo que impide salir de esta hoja hacia adelante (Siguiente, la vuelta que sigue o una sección posterior).
  const claveHoja = currentPage ? `${currentPage.id}#${rutaActual}` : "";
  const bloqueos = bloqueosDePagina(currentPage, esRespondible, (node) => nodeState.get(node.rowIndex)?.visible ?? false, contexto,
    (node) => esObligatoria(node, contexto));
  const marcadasAlSeguir = new Set(intentoEn === claveHoja ? bloqueos.map((b) => b.rowIndex) : []);
  /** El foco y la vista van a la pregunta, con su mensaje a la vista, en el cuadro siguiente al montar la hoja. */
  const enfocarPregunta = (name: string) => window.requestAnimationFrame(() => {
    const card = hoja.current?.ownerDocument.querySelector<HTMLElement>(`[data-pregunta-prueba="${CSS.escape(name)}"]`);
    // Una lista larga no cabe: se ve desde su enunciado (bajo la cabecera fija de la sección) y no desde su mitad.
    const alto = hoja.current?.parentElement?.clientHeight ?? 0;
    card?.scrollIntoView({ block: card.offsetHeight > alto * 0.8 ? "start" : "center" });
    card?.querySelector<HTMLElement>("input, textarea, select, button[role=radio], button[role=checkbox], button[aria-pressed]")?.focus({ preventScroll: true });
  });
  /** true si la hoja deja seguir; si no, marca lo pendiente y lleva a la primera pregunta con problema. */
  const puedeSeguir = () => {
    if (!bloqueos.length) return true;
    setIntentoEn(claveHoja);
    enfocarPregunta(bloqueos[0]!.name);
    return false;
  };
  const irASeccion = (i: number) => {
    if (i > clampedIdx && !puedeSeguir()) { setPanelAbierto(null); return; }
    setPanelAbierto(null);
    setPageIdx(i);
  };
  const avanzar = () => {
    if (!puedeSeguir()) return;
    if (pasoSiguiente) { setActivas((prev) => ({ ...prev, ...pasoSiguiente.activas })); setPageIdx(pasoSiguiente.pagina); }
    else setPageIdx(Math.min(clampedIdx + 1, visiblePages.length - 1));
  };
  const retroceder = () => {
    if (pasoAnterior) { setActivas((prev) => ({ ...prev, ...pasoAnterior.activas })); setPageIdx(pasoAnterior.pagina); }
    else setPageIdx(Math.max(clampedIdx - 1, 0));
  };
  const agregarInstancia = () => {
    if (!repActual) return;
    setAgregadas((prev) => ({ ...prev, [claveActual]: nActual + 1 }));
    irAInstancia(nActual + 1, paginasRep[0] ?? clampedIdx);
  };
  const quitarUltimaInstancia = () => {
    if (!repActual || nActual <= 1) return;
    // Las respuestas de la instancia quitada se borran (también las de sus repeticiones de adentro): si se vuelve a
    // agregar, empieza vacía.
    setAnswers((prev) => sinRespuestasDeVuelta(prev, repActual, exteriorActivo(ctx, repActual, activas), nActual, ctx));
    setAgregadas((prev) => ({ ...prev, [claveActual]: nActual - 1 }));
  };
  const esUltima = clampedIdx >= visiblePages.length - 1 && !haySiguienteInstancia;
  const deEjemplo = useResponderSeccion({
    preferidas: preferidasDeEjemplo,
    nodos: currentPage?.nodes ?? [], pendiente: pendienteDeEjemplo, opciones: opcionesDeEjemplo,
    respuestas: contexto, responder: setAnswer, clave: claveHoja,
    puedeSeguir: !esUltima && bloqueos.length === 0, seguir: avanzar,
    // Parado en una hoja que no deja seguir: se marca lo pendiente y se lleva a la primera, como con Siguiente.
    alBloquear: () => { if (!esUltima && bloqueos.length) puedeSeguir(); },
  });
  // Instancia de cada pendiente dentro de una repetición, para listarlas en orden.
  const ordenDeInstancia = new Map<Pendiente, string>();
  const pendientes = pendientesParaFinalizar(visiblePages, esRespondible, (node) => nodeState.get(node.rowIndex)?.visible ?? false, contexto, (node) => esObligatoria(node, contexto))
    .map((p) => {
      const rep = repDeSeccion(visiblePages[p.pagina]?.id ?? "");
      const n = rep ? cuantasInstancias(ctx, rep, activas) : 0;
      if (!rep || (n <= 1 && !rep.padre)) return p;
      const ruta = rutaActiva(ctx, rep, activas);
      const conInstancia = { ...p, enunciado: `${textoPreguntaPlano(p.enunciado, lector)} (${rotuloDeVuelta(ruta, n)})` };
      ordenDeInstancia.set(conInstancia, ruta);
      return conInstancia;
    });
  // En cada repetición lo pendiente se revisa instancia por instancia.
  // Con repeticiones anidadas, todas las vueltas de adentro de cada vuelta de afuera.
  const instanciaDePendiente = new Map<Pendiente, Record<string, number>>();
  ctx.repeticiones.forEach((rep) => {
    // Todas las páginas de la repetición, también las que en la vuelta que se mira están ocultas.
    const paginas = pages.map((p) => (repDeSeccion(p.id)?.id === rep.id ? p : { nodes: [] }));
    const activa = rutaActiva(ctx, rep, activas);
    for (const ruta of rutasDe(ctx, rep)) {
      if (ruta === activa) continue;
      const n = ctx.instancias.get(claveConteo(rep.nombre, ruta.includes(".") ? ruta.slice(0, ruta.lastIndexOf(".")) : "")) ?? 0;
      const vista = vistaDeRuta(contexto, ctx.repeticiones, rep, ruta) as Record<string, SimValue>;
      const prep = ctx.preparar(rep.id, ruta);
      const ve = (relevant: string) => evaluateRelevance(relevant, vista, prep).visible;
      const visibleEn = (node: BuilderNode) => seccionVisibleEn(structure, node.sectionId, ve) && (!node.relevant || ve(node.relevant));
      pendientesParaFinalizar(paginas, esRespondible, visibleEn, vista, (node) => esObligatoria(node, vista)).map((p) => {
        // La página en el recorrido visible; si en la vuelta que se mira está oculta, la primera de la repetición.
        const i = visiblePages.indexOf(pages[p.pagina]!);
        return { ...p, pagina: i >= 0 ? i : Math.max(visiblePages.findIndex((v) => repDeSeccion(v.id)?.id === rep.id), 0) };
      }).forEach((p) => {
        // El enunciado se lee con las respuestas de su instancia (`${current_label}` dice el servicio de esa fila).
        const conInstancia = { ...p, enunciado: `${textoPreguntaPlano(p.enunciado, lectorCon(vista))} (${rotuloDeVuelta(ruta, n)})` };
        instanciaDePendiente.set(conInstancia, activasParaRuta(ctx, rep, ruta));
        ordenDeInstancia.set(conInstancia, ruta);
        pendientes.push(conInstancia);
      });
    }
  });
  pendientes.sort((a, b) => a.pagina - b.pagina || (ordenDeInstancia.get(a) ?? "").localeCompare(ordenDeInstancia.get(b) ?? "", undefined, { numeric: true }) || a.rowIndex - b.rowIndex);
  const pendientesSet = new Set(pendientes.filter((p) => !instanciaDePendiente.has(p)).map((p) => p.rowIndex));
  const irAPendiente = (p: Pendiente) => {
    const inst = instanciaDePendiente.get(p);
    if (inst) setActivas((prev) => ({ ...prev, ...inst }));
    setPageIdx(p.pagina);
    // La hoja se monta con la página nueva: el foco va al control de la pregunta en el siguiente cuadro.
    enfocarPregunta(p.name);
  };
  const finalizar = () => {
    setIntentoFinalizar(true);
    if (pendientes.length === 0) { setFinalizada(true); return; }
    window.requestAnimationFrame(() => hoja.current?.querySelector(".xfsp-faltan")?.scrollIntoView({ block: "nearest" }));
  };

  const progressFraction = visiblePages.length
    ? (clampedIdx + 1) / visiblePages.length
    : 0;

  const vista = (
    <div
      className="pulso-graph-overlay pulso-xfsim-overlay is-embebido"
      role="region"
      aria-label="Probar formulario"
    >
      <CabeceraDePestana
        pestana="probar"
        chips={[{ id: "respondidas", valor: answeredCount, base: visibleQuestions.length, label: "respondidas de las que se muestran", rank: 1 }]}
        control={<div className="pulso-graph-header-right">
          {currentPage ? (
            <AccesosPaneles abierto={panelAbierto} respondidas={respondidas.length}
              onAlternar={(panel) => {
                setPanelAbierto((actual) => (actual === panel ? null : panel));
                // El panel se abre arriba de la hoja: la vista sube a él.
                hoja.current?.parentElement?.scrollTo({ top: 0 });
              }} />
          ) : null}
          {deEjemplo.sinEjemplo.length ? (
            <span className="pulso-xfsim-sin-ejemplo" role="status" title={deEjemplo.sinEjemplo.join(", ")}>
              {deEjemplo.sinEjemplo.length === 1 ? "1 pregunta" : `${deEjemplo.sinEjemplo.length} preguntas`} sin respuesta de ejemplo que cumpla su regla
            </span>
          ) : null}
          {currentPage && !finalizada ? (
            <>
              <span className="pulso-xfsim-responder" role="group" aria-label="Responder con valores de ejemplo">
                <span className="pulso-xfsim-responder__rotulo" aria-hidden="true" title="Responder con valores de ejemplo"><Wand2 size={13} /><span> Responder</span></span>
                <button type="button" className="pulso-xfsim-pill" onClick={deEjemplo.responderSeccion} disabled={deEjemplo.activo}
                  aria-label="Responder la sección"
                  title="Responde con valores de ejemplo las preguntas visibles sin responder de esta sección">
                  La sección
                </button>
                <button type="button" className="pulso-xfsim-pill" onClick={deEjemplo.responderTodo} disabled={deEjemplo.activo}
                  aria-label="Responder todo"
                  title="Responde con valores de ejemplo sección por sección hasta la última o hasta una que no deje seguir">
                  Todo
                </button>
              </span>
            </>
          ) : null}
          {currentPage ? (
            <button type="button" className="pulso-xfsim-pill" onClick={() => { deEjemplo.limpiar(); reset(); }}>
              <RotateCcw size={13} /> Reiniciar
            </button>
          ) : null}
        </div>}
      />

      <div className="pulso-xfsim-progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progressFraction})` }} />
      </div>

      <div className="pulso-xfsim-main con-paneles" data-qa-geometry-group="xlsform/prueba-columnas" data-qa-geometry-contract="intrinsic">
        {currentPage ? <RecorridoPrueba secciones={secciones} onIr={irASeccion} desplegado={panelAbierto === "recorrido"} /> : null}
        {currentPage ? (
          finalizada ? (
            <div className="pulso-xfsim-sheet">
              <PruebaFinalizada respondidas={answeredCount} onVolver={() => setFinalizada(false)} onReiniciar={reset} onDescargar={descargarRespuestas} />
            </div>
          ) : (
          <div className="pulso-xfsim-sheet" key={`${currentPage.id}#${rutaActual}`} ref={hoja}>
            <header className="pulso-xfsim-page-head">
              <div className="pulso-xfsim-page-title">
                <strong><TextoPregunta texto={currentPage.title} lector={lector} /></strong>
                {repActual ? (
                  <span className="pulso-xfsim-instancia">
                    {rotuloDeVuelta(rutaActual, nActual)}
                    {tieneConteoFijo(repActual) ? null : (
                      <>
                        <button type="button" className="pulso-xfsim-pill" onClick={agregarInstancia}>Agregar otra</button>
                        {nActual > 1 && kActual === nActual ? (
                          <button type="button" className="pulso-xfsim-pill" onClick={quitarUltimaInstancia}>Quitar esta</button>
                        ) : null}
                      </>
                    )}
                  </span>
                ) : null}
              </div>
              <span className="pulso-xfsim-page-count">
                Sección {clampedIdx + 1} de {visiblePages.length}
              </span>
            </header>

            {focoOculto ? (
              <p className="pulso-xfsim-foco-oculto" role="status">
                "{textoPreguntaPlano(nodoDe.get(focoOculto)?.label || focoOculto, lector)}" todavía no aparece porque depende de respuestas
                anteriores. Responde desde aquí para llegar a ella.
              </p>
            ) : null}

            <div className="pulso-xfsim-cards" data-qa-geometry-group="xlsform/prueba-preguntas" data-qa-geometry-contract="intrinsic">
              {grillas.get(currentPage.id) ? (
                <GrillaPrueba
                  grilla={grillas.get(currentPage.id)!}
                  valores={contexto}
                  opcionesFiltradas={opcionesFiltradas}
                  onAnswer={setAnswer}
                  lector={lector}
                  visible={(node) => nodeState.get(node.rowIndex)?.visible ?? true}
                />
              ) : currentPage.nodes.map((node) => (
                <QuestionSlot
                  key={node.rowIndex}
                  node={node}
                  state={nodeState.get(node.rowIndex) ?? ALWAYS_VISIBLE}
                  value={contexto[node.name]}
                  choicesByList={opcionesPorLista}
                  opcionesFiltradas={opcionesFiltradas.get(node.rowIndex)}
                  filtroSinAplicar={sinAplicar.has(node.rowIndex)}
                  soloLectura={esSoloLectura(node, contexto)}
                  ordenar={(items) => opcionesEnOrden(items, node.parameters, contexto, semilla, node.rowIndex)}
                  onAnswer={setAnswer}
                  onEdit={handleEdit}
                  lector={lector}
                  error={restriccionIncumplida(node, contexto[node.name], contexto)}
                  marcarPendiente={(intentoFinalizar && pendientesSet.has(node.rowIndex)) || marcadasAlSeguir.has(node.rowIndex)}
                  obligatoria={esObligatoria(node, contexto)}
                />
              ))}
            </div>

            {intentoFinalizar && esUltima && pendientes.length > 0 ? (
              <FaltantesPrueba pendientes={pendientes} lector={lector} onIr={irAPendiente} />
            ) : null}

            <PieDePrueba
              posicion={clampedIdx + 1}
              total={visiblePages.length}
              puedeVolver={clampedIdx > 0 || hayAnteriorInstancia}
              esUltima={esUltima}
              aviso={intentoEn === claveHoja ? avisoDeBloqueo(bloqueos) : ""}
              onAnterior={retroceder}
              onSiguiente={avanzar}
              onFinalizar={finalizar}
            />
          </div>
          )
        ) : (
          <div className="pulso-xfsim-empty">
            <EstadoVacio
              tamano="normal"
              icono={<CirclePlay size={20} aria-hidden="true" />}
              titulo="El formulario todavía no tiene preguntas"
              descripcion="Se agregan en el Constructor y se prueban aquí."
              accion={onIrAlConstructor ? <IrAlConstructor onClick={onIrAlConstructor} /> : undefined}
            />
          </div>
        )}
        {currentPage ? (
          <RespuestasPrueba respuestas={respondidas.map((r) => ({ ...r, enunciado: textoPreguntaPlano(r.enunciado, lector) }))}
            calculos={calculosDados(structure?.outline ?? [], contexto).map((c) => ({ ...c, enunciado: textoPreguntaPlano(c.enunciado, lector) }))}
            onIrPregunta={irAPreguntaEnPrueba} desplegado={panelAbierto === "respuestas"} />
        ) : null}
      </div>
    </div>
  );
  return vista;
}

// -----------------------------------------------------------------------------
// Card de pregunta (con slot animable para aparecer/desaparecer por lógica)
// -----------------------------------------------------------------------------

function QuestionSlot({
  node,
  state,
  value,
  choicesByList,
  opcionesFiltradas,
  filtroSinAplicar = false,
  soloLectura = false,
  ordenar,
  onAnswer,
  onEdit,
  lector,
  error,
  marcarPendiente,
  obligatoria,
}: {
  node: BuilderNode;
  state: VisState;
  value: SimValue | undefined;
  choicesByList: Map<string, ChoiceItem[]>;
  /** Códigos que deja ver el filtro de opciones de la pregunta; sin valor, se muestra toda la lista. */
  opcionesFiltradas?: ReadonlySet<string>;
  /** Tiene filtro de opciones y Probar no lo aplica: muestra la lista completa y lo dice. */
  filtroSinAplicar?: boolean;
  /** `read_only`: se muestra con su respuesta y no se puede cambiar. */
  soloLectura?: boolean;
  /** Orden en que se muestran las opciones (orden al azar de la pregunta, si lo pide). */
  ordenar?: (items: ChoiceItem[]) => ChoiceItem[];
  onAnswer: (name: string, value: SimValue) => void;
  onEdit?: (rowIndex: number) => void;
  lector: LectorReferencias;
  /** Mensaje de la regla que la respuesta incumple. */
  error: string | null;
  /** Al intentar finalizar: esta pregunta impide terminar. */
  marcarPendiente: boolean;
  /** Obligatoria ahora: siempre, o porque se cumple su «obligatoria solo si …». */
  obligatoria: boolean;
}) {
  const visible = state.visible;
  const accent = paletteForType(node.typeInfo.base);
  const Icon = iconForType(node.typeInfo.base);
  const answered = hasAnswer(value);
  const pendingRequired = obligatoria && !answered && node.kind === "question";

  return (
    <div
      className={`pulso-xfsim-slot${visible ? " is-visible" : ""}`}
      aria-hidden={!visible}
    >
      <div className="pulso-xfsim-slot-inner">
        <article
          className={`pulso-xfsim-card${node.kind === "note" ? " is-note" : ""}${marcarPendiente ? " is-pendiente" : ""}${error ? " is-error" : ""}`}
          data-pregunta-prueba={node.name}
          style={{ "--xfsim-accent": accent } as CSSProperties}
        >
          <header className="pulso-xfsim-card-head">
            <span
              className="pulso-xfsim-card-icon"
              style={{ color: accent }}
              aria-hidden="true"
            >
              <Icon size={13} />
            </span>
            <span className="pulso-xfsim-card-label">
              <TextoPregunta texto={node.label || node.name} lector={lector} />
              {pendingRequired ? (
                <i className="pulso-xfsim-req" title="Obligatoria sin responder" />
              ) : null}
            </span>
            {state.advanced ? (
              <span
                className="pulso-xfsim-adv"
                title="Este salto usa funciones que el simulador no evalúa"
              >
                <GitBranch size={10} /> lógica avanzada
              </span>
            ) : null}
            {soloLectura ? <span className="pulso-xfsim-adv" title="La columna read_only impide cambiar la respuesta">solo lectura</span> : null}
            {filtroSinAplicar ? (
              <span
                className="pulso-xfsim-adv"
                data-aviso="filtro-sin-aplicar"
                title="Probar no evalúa este filtro de opciones: se muestra la lista completa y en campo se verán menos opciones"
              >
                <GitBranch size={10} /> filtro sin aplicar
              </span>
            ) : null}
            {onEdit ? (
              <button
                type="button"
                className="pulso-xfsim-edit"
                aria-label="Editar en Constructor"
                title="Editar en Constructor"
                data-accion="editar-en-constructor"
                tabIndex={visible ? 0 : -1}
                onClick={() => onEdit(node.rowIndex)}
              >
                <Pencil size={12} />
              </button>
            ) : null}
          </header>
          {pistaLegible(node) ? <TextoPregunta como="p" className="pulso-xfsim-hint" texto={pistaLegible(node)} lector={lector} /> : null}
          <QuestionControl
            node={node}
            value={value}
            disabled={!visible || soloLectura}
            choicesByList={choicesByList}
            opcionesFiltradas={opcionesFiltradas}
            ordenar={ordenar}
            onAnswer={onAnswer}
            lector={lector}
            invalido={Boolean(error) || marcarPendiente}
          />
          {error && visible ? (
            <p className="pulso-xfsim-error" role="alert"><TextoPregunta texto={error} lector={lector} /></p>
          ) : marcarPendiente && visible ? (
            <p className="pulso-xfsim-error"><TextoPregunta texto={avisoObligatoria(node)} lector={lector} /></p>
          ) : null}
        </article>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Control por tipo de pregunta
// -----------------------------------------------------------------------------

const conOtro = (items: ChoiceItem[], orOther?: boolean): ChoiceItem[] =>
  orOther && items.length && !items.some((i) => i.name === "other") ? [...items, { rowIndex: -1, name: "other", label: "Otro" }] : items;

function QuestionControl({
  node,
  value,
  disabled,
  choicesByList,
  opcionesFiltradas,
  ordenar,
  onAnswer,
  lector,
  invalido,
}: {
  node: BuilderNode;
  value: SimValue | undefined;
  disabled: boolean;
  choicesByList: Map<string, ChoiceItem[]>;
  opcionesFiltradas?: ReadonlySet<string>;
  ordenar?: (items: ChoiceItem[]) => ChoiceItem[];
  onAnswer: (name: string, value: SimValue) => void;
  lector: LectorReferencias;
  invalido: boolean;
}) {
  const base = node.typeInfo.base;
  const nombre = textoPreguntaPlano(node.label || node.name, lector);
  const ariaInvalid = invalido || undefined;

  if (node.kind === "note") return null;

  if (base === "select_one" || base === "select_multiple") {
    // Con or_other la plataforma agrega la opción "Otro" (código other) al final de la lista.
    const todas = conOtro(choicesByList.get(node.typeInfo.listName) ?? [], node.typeInfo.orOther);
    if (!todas.length) {
      return (
        <div className="pulso-xfsim-options-empty">
          Sin opciones en la lista <TechTerm t={node.typeInfo.listName || "choices"} />
        </div>
      );
    }
    const filtradas = opcionesFiltradas ? todas.filter((item) => opcionesFiltradas.has(item.name)) : todas;
    const items = ordenar ? ordenar(filtradas) : filtradas;
    if (!items.length) {
      return (
        <div className="pulso-xfsim-options-empty">
          Sus opciones dependen de respuestas anteriores; con las actuales no queda ninguna.
        </div>
      );
    }

    // select_one con appearance minimal/dropdown/autocomplete → select nativo.
    const tokens = appearanceTokens(node);
    if (
      base === "select_one" &&
      (tokens.includes("minimal") || tokens.includes("dropdown") || tokens.includes("autocomplete"))
    ) {
      const current = typeof value === "string" ? value : "";
      return (
        <div className="pulso-xfsim-selectwrap">
          <select
            className="pulso-xfsim-input pulso-xfsim-select"
            value={current}
            disabled={disabled}
            aria-label={nombre}
            onChange={(event) => onAnswer(node.name, event.target.value)}
          >
            <option value="">Seleccionar…</option>
            {items.map((item) => (
              <option key={`${item.rowIndex}-${item.name}`} value={item.name}>
                {textoPreguntaPlano(item.label || item.name, lector)}
              </option>
            ))}
          </select>
          <span className="pulso-xfsim-select-chev" aria-hidden="true">
            <ChevronDown size={13} />
          </span>
        </div>
      );
    }

    const multi = base === "select_multiple";
    const selectedValues = multi
      ? Array.isArray(value)
        ? value
        : []
      : typeof value === "string" && value
        ? [value]
        : [];
    const opciones = (
      <div
        className={`pulso-xfsim-options${CLASE_DISPOSICION[disposicionOpciones(node)]}`}
        style={{ "--xfsim-escala-n": items.length } as CSSProperties}
        role={multi ? "group" : "radiogroup"}
        aria-label={nombre}
      >
        {items.map((item) => {
          const isSelected = selectedValues.includes(item.name);
          return (
            <button
              key={`${item.rowIndex}-${item.name}`}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={isSelected}
              className={`pulso-xfsim-option${isSelected ? " is-selected" : ""}`}
              disabled={disabled}
              onClick={() => {
                if (multi) {
                  const next = isSelected
                    ? selectedValues.filter((v) => v !== item.name)
                    : [...selectedValues, item.name];
                  onAnswer(node.name, next);
                } else {
                  onAnswer(node.name, isSelected ? "" : item.name);
                }
              }}
            >
              <span
                className={`pulso-xfsim-option-mark${multi ? " is-multi" : ""}`}
                aria-hidden="true"
              >
                <Check size={12} className="pulso-xfsim-option-check" />
              </span>
              <TextoPregunta className="pulso-xfsim-option-label" texto={item.label || item.name} lector={lector} />
            </button>
          );
        })}
      </div>
    );
    if (multi && tokens.includes("minimal")) return <MultipleDesplegable marcadas={selectedValues.length}>{opciones}</MultipleDesplegable>;
    // Tabla de lugares: debajo de la selección, una fila por opción marcada (solo se dibuja).
    return node.ordenTabla ? <>{opciones}{selectedValues.length < 2 ? <p className="pulso-xfsim-rank-help">Marca las opciones; con dos o más aparece la tabla para darles su lugar.</p> : null}<TablaDeLoMarcado config={node.ordenTabla} choices={todas} marcadas={selectedValues} /></> : opciones;
  }

  if (base === "rank") {
    const todas = choicesByList.get(node.typeInfo.listName) ?? [];
    if (!todas.length) {
      return (
        <div className="pulso-xfsim-options-empty">
          Sin opciones en la lista <TechTerm t={node.typeInfo.listName || "choices"} />
        </div>
      );
    }
    const items = opcionesFiltradas ? todas.filter((item) => opcionesFiltradas.has(item.name)) : todas;
    if (!items.length) {
      return (
        <div className="pulso-xfsim-options-empty">
          Sus opciones dependen de respuestas anteriores; con las actuales no queda ninguna.
        </div>
      );
    }
    // Valor XLSForm de rank: names en orden, separados por espacio.
    const order =
      typeof value === "string" && value.trim() !== "" ? value.trim().split(/\s+/) : [];
    return (
      <div className="pulso-xfsim-options" role="group" aria-label={nombre}>
        <span className="pulso-xfsim-rank-help">Toca en orden de prioridad; vuelve a tocar para quitar</span>
        {items.map((item) => {
          const position = order.indexOf(item.name);
          const isSelected = position >= 0;
          return (
            <button
              key={`${item.rowIndex}-${item.name}`}
              type="button"
              aria-pressed={isSelected}
              className={`pulso-xfsim-option${isSelected ? " is-selected" : ""}`}
              disabled={disabled}
              onClick={() => {
                const next = isSelected
                  ? order.filter((name) => name !== item.name)
                  : [...order, item.name];
                onAnswer(node.name, next.join(" "));
              }}
            >
              <span
                className={`pulso-xfsim-option-mark is-multi${isSelected ? " is-rank" : ""}`}
                aria-hidden="true"
              >
                {isSelected ? (
                  <span className="pulso-xfsim-rank-pos">{position + 1}</span>
                ) : (
                  <Check size={12} className="pulso-xfsim-option-check" />
                )}
              </span>
              <TextoPregunta className="pulso-xfsim-option-label" texto={item.label || item.name} lector={lector} />
            </button>
          );
        })}
      </div>
    );
  }

  if (base === "range") {
    const { start, end, step } = rangeParamsForNode(node);
    return (
      <RangoPrueba
        start={start}
        end={end}
        step={step}
        valor={typeof value === "string" ? value : ""}
        nombre={nombre}
        disabled={disabled}
        onCambio={(v) => onAnswer(node.name, v)}
      />
    );
  }

  if (base === "barcode") {
    return (
      <div className="pulso-xfsim-barcode">
        <span className="pulso-xfsim-barcode-icon" aria-hidden="true">
          <QrCode size={14} />
        </span>
        <input
          className="pulso-xfsim-input pulso-xfsim-barcode-input"
          type="text"
          placeholder="Código escaneado o digitado"
          disabled={disabled}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onAnswer(node.name, event.target.value)}
        />
      </div>
    );
  }

  if (base === "integer" || base === "decimal") {
    return (
      <>
      <input
        className="pulso-xfsim-input"
        type="number"
        inputMode={base === "integer" ? "numeric" : "decimal"}
        step={base === "integer" ? 1 : "any"}
        placeholder={base === "integer" ? "Escribe un número" : "Escribe un número decimal"}
        disabled={disabled}
        aria-label={nombre}
        aria-invalid={ariaInvalid}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onAnswer(node.name, event.target.value)}
      />
      {/(^|\s)thousands-sep(\s|$)/.test(node.appearance ?? "") && typeof value === "string" ? <CifraConMiles valor={value} /> : null}
      </>
    );
  }

  if (base === "text") {
    const comun = { placeholder: "Escribe una respuesta", disabled, "aria-label": nombre, "aria-invalid": ariaInvalid, value: typeof value === "string" ? value : "" };
    // "Varias líneas" (multiline) se responde en un área que crece, como en la plataforma de campo.
    return /(^|\s)multiline(\s|$)/.test(node.appearance ?? "")
      ? <textarea {...comun} className="pulso-xfsim-input is-wide is-lineas" rows={3} onChange={(event) => onAnswer(node.name, event.target.value)} />
      : <input {...comun} className="pulso-xfsim-input is-wide" type="text" onChange={(event) => onAnswer(node.name, event.target.value)} />;
  }

  const parcial = aparienciaFecha(node);
  if (parcial) {
    return <FechaParcial apariencia={parcial} valor={typeof value === "string" ? value : ""} nombre={nombre} disabled={disabled}
      ariaInvalid={ariaInvalid} onCambio={(v) => onAnswer(node.name, v)} />;
  }

  if (base === "date" || base === "time" || base === "datetime") {
    const inputType = base === "datetime" ? "datetime-local" : base;
    return (
      <input
        className="pulso-xfsim-input"
        type={inputType}
        disabled={disabled}
        aria-label={nombre}
        aria-invalid={ariaInvalid}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onAnswer(node.name, event.target.value)}
      />
    );
  }

  if (base === "acknowledge") {
    const isOn = value === "OK";
    return (
      <div className="pulso-xfsim-options" role="group" aria-label={nombre}>
        <button
          type="button"
          role="checkbox"
          aria-checked={isOn}
          className={`pulso-xfsim-option${isOn ? " is-selected" : ""}`}
          disabled={disabled}
          onClick={() => onAnswer(node.name, isOn ? "" : "OK")}
        >
          <span className="pulso-xfsim-option-mark is-multi" aria-hidden="true">
            <Check size={12} className="pulso-xfsim-option-check" />
          </span>
          <span className="pulso-xfsim-option-label">Entendido</span>
        </button>
      </div>
    );
  }

  // Tipos que solo se capturan en campo (gps, foto, audio, código, …).
  const PlaceholderIcon = iconForType(base);
  return (
    <div className="pulso-xfsim-placeholder">
      <PlaceholderIcon size={14} />
      <span>{typeLabel(base)}</span>
      <em>se captura en campo</em>
    </div>
  );
}
