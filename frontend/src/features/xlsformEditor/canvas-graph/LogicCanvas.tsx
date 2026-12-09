// =============================================================================
// canvas-graph/LogicCanvas.tsx — overlay del mapa de lógica
// =============================================================================
// Vista jerárquica del workbook (post-rediseño): cada sección es una card
// colapsable; las preguntas internas solo se ven si la sección está
// expandida. Las flechas conectan únicamente preguntas/secciones unidas
// por relevant/constraint/calculation/choice_filter — el catálogo de
// opciones se muestra inline dentro de las preguntas select y los demás
// campos lógicos viven también en el inspector.
//
// Interacciones:
//
//   * Drag fondo            → pan.
//   * Wheel sobre lienzo    → zoom.
//   * Click sección         → toggle expandir/colapsar.
//   * Click pregunta        → la selecciona, atenúa los no relacionados y abre
//                            su panel (`DetalleNodo`); nunca sale del Mapa.
//   * Click fondo           → deselecciona.
//   * Drag desde anchor →   → escribe `relevant` en el destino con
//                            `${source} != ''`. Sin picker (solo hay un
//                            tipo de relación posible en este diseño).
// =============================================================================

import { accionRueda, cajaConAristas, encuadreInicial, zoomAnclado, type Camara } from "./camara";
import { conteoEnPalabras } from "./conteoEnPalabras";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  CircleDot,
  Edit3,
  Folder,
  Info,
  Maximize2,
  Pencil,
  Trash2,
  ZoomIn,
  ZoomOut,
  X,
} from "lucide-react";
import type { BuilderStructure, CatalogSummary } from "../types";
import { buildLogicGraph } from "./buildGraph";
import type { GraphNode } from "./buildGraph";
import { layoutLogicGraph } from "./autoLayout";
import { reglasInternas } from "./reglasInternas";
import { GraphNodeCard } from "./GraphNodeCard";
import { CanvasToolbar } from "./CanvasToolbar";
import { ConnectionConditionPicker } from "./ConnectionConditionPicker";
import { combinarCondicion, quitarRama, reemplazarRama } from "./condicionConexion";
import { GraphEdgeArrow, GraphEdgeMarkers } from "./GraphEdgeArrow";
import { DetalleNodo, compactTitle, nodeDisplayName } from "./DetalleNodo";
import { conteoDeRelaciones } from "./relacionesNodo";
import { desplazamientoParaMostrar, seccionesQueContienen } from "./encuadreNodo";
import "../styles/xfGraph";
import { splitLogicalGroups, splitTopLevelLogical, stripOuterParens, summarizeSameVariableOptions, nameToRef, humanizeRelevantWithLabels } from "./logicaTexto";
import type { LabelLookup, VarTitleLookup } from "./logicaTexto";
import { alcanceDelMapa, lecturaDelMapa } from "./lecturaMapa";
import { useFormaLogica } from "./formaLogica";
import { VistaListaLogica } from "./VistaListaLogica";
import { listaLogica } from "./listaLogicaModel";
import { lecturaPlana, type LectorReferencias } from "../helpers/markdownPregunta";
import { CabeceraDePestana, chipConteo } from "../shell/CabeceraDePestana";

/** Zoom mínimo. "Ajustar a la pantalla" debe poder mostrar el mapa entero aunque una sección desplegada lo alargue
 *  (el formulario de medios llega a 47 bloques en una columna, que al 30 % se salía por abajo). */
const ZOOM_MIN = 0.1;

export type LogicCanvasProps = {
  open: boolean;
  /** Solo el overlay (Carga) se cierra; embebido en una pestaña del editor no hay "Cerrar" (ítem 50). */
  onClose?: () => void;
  structure: BuilderStructure | null;
  catalogs: CatalogSummary[];
  readOnly?: boolean;
  title?: string;
  backLabel?: string;
  /** "Editar en Constructor" del panel del nodo: la única salida del Mapa al Constructor. */
  onEditarEnConstructor?: (rowIndex: number) => void;
  /** Escribe la expresión de visibilidad (`relevant`) cuando el usuario
   *  declara una nueva conexión via drag-arrow. */
  onSetRelevant?: (rowIndex: number, expression: string) => void;
  /** Dentro de una pestaña del editor (2026-10-15): sin portal, sin "Volver" ni "Cerrar", y Esc no cierra. */
  embebido?: boolean;
  /** Acciones extra en la cabecera (p. ej. "Lógica de SurveyMonkey" en el editor). */
  acciones?: ReactNode;
  /** Fila a enfocar desde fuera (la lista de lógica de la pestaña): selecciona su nodo y lo encuadra. */
  seleccionFila?: number | null;
};

export function LogicCanvas({
  open,
  onClose,
  structure,
  catalogs,
  readOnly = false,
  title = "Mapa de lógica",
  backLabel = "Volver al editor",
  onEditarEnConstructor,
  onSetRelevant,
  embebido = false,
  seleccionFila = null,
  acciones,
}: LogicCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  // Mapa o Lista (`?forma=lista`): solo embebido en la pestaña Lógica. El overlay de Carga es siempre mapa.
  const [formaPedida, setForma] = useFormaLogica();
  const forma = embebido ? formaPedida : "mapa";
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  // Zoom anclado a un punto (camara.ts): el cursor con la rueda, el centro del lienzo con botones y teclado.
  const camaraRef = useRef<Camara>({ zoom: 1, pan: { x: 0, y: 0 } });
  camaraRef.current = { zoom, pan };
  const zoomEn = (nuevo: (z: number) => number, punto?: { x: number; y: number }) => {
    const r = svgRef.current?.getBoundingClientRect();
    const centro = punto ?? { x: (r?.width ?? 0) / 2, y: (r?.height ?? 0) / 2 };
    const cam = zoomAnclado(camaraRef.current, nuevo(camaraRef.current.zoom), centro);
    camaraRef.current = cam;
    setZoom(cam.zoom);
    setPan(cam.pan);
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (seleccionFila != null) setSelectedId(`q:${seleccionFila}`);
  }, [seleccionFila]);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(),
  );
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Estado de creación de edge (drag desde anchor).
  const [edgeDraft, setEdgeDraft] = useState<{
    sourceId: string;
    cursorX: number;
    cursorY: number;
  } | null>(null);
  const [edgeHoverTargetId, setEdgeHoverTargetId] = useState<string | null>(
    null,
  );
  /** Índice del edge sobre el que está el mouse — para mostrar la
   *  etiqueta "si X = Y" cerca del centro del path. */
  const [hoveredEdgeIdx, setHoveredEdgeIdx] = useState<number | null>(null);
  /** Índice del edge clicado — aísla esa rama (todas las demás se
   *  atenúan). El select de nodo ya NO atenúa: ahora solo este lo hace,
   *  y el efecto se dispara únicamente al hacer click en una flecha,
   *  no al pasar el mouse. */
  const [selectedEdgeIdx, setSelectedEdgeIdx] = useState<number | null>(null);
  /** Confirmación inline de borrado de la relación seleccionada. Se
   *  arma con el botón "Eliminar" del panel o con la tecla Supr, y se
   *  resuelve con "Sí, eliminar" / "Cancelar" dentro del mismo panel —
   *  nunca un window.confirm. */
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  /** unitKey del bundle que se está borrando: sus edges se pintan
   *  desvaneciéndose ~200ms antes de que el dato desaparezca. */
  const [deletingUnitKey, setDeletingUnitKey] = useState<string | null>(null);

  // ── Drag libre de cards (estilo Obsidian Canvas) ──────────────────
  // Cada vez que el usuario arrastra una card, registramos su posición
  // override en `nodePositions`. El layout greedy se respeta como
  // baseline; los nodos con override en este map se renderizan en
  // (x, y) absoluto. "Auto-layout" del toolbar limpia el map.
  const [nodePositions, setNodePositions] = useState<
    Map<string, { x: number; y: number }>
  >(new Map());
  /** Drag de una card en curso. `cardOriginX/Y` es la posición de la
   *  card al inicio del drag; los deltas del cursor se suman a esos
   *  valores (no nos importa donde estaba el cursor cuando empezó). */
  const cardDragRef = useRef<{
    nodeId: string;
    cardOriginX: number;
    cardOriginY: number;
    cursorOriginX: number;
    cursorOriginY: number;
    moved: boolean;
  } | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);

  // ── Toolbar: snap + undo de drags + filtro por tipo de dependencia ──
  const [snapToGrid, setSnapToGrid] = useState(false);
  const SNAP_GRID = 16;
  /** Historia de cambios de `nodePositions` para Cmd/Ctrl+Z. Cada
   *  entrada es un snapshot inmutable del map de posiciones tomado
   *  ANTES del cambio. Se pushea al inicio de cada drag y al hacer
   *  reset; se popea con undo. */
  const [positionHistory, setPositionHistory] = useState<
    Array<Map<string, { x: number; y: number }>>
  >([]);
  const undoLastDrag = () => {
    setPositionHistory((hist) => {
      if (hist.length === 0) return hist;
      const prev = hist[hist.length - 1]!;
      setNodePositions(prev);
      return hist.slice(0, -1);
    });
  };

  // ── Picker de condición al conectar ──────────────────────────────
  // Cuando el usuario suelta una flecha drag-arrow sobre un target,
  // mostramos un mini-modal en la posición del cursor con opciones
  // para definir QUÉ condición usar — "tiene valor", "es igual a X",
  // "es distinto de X", o las opciones del catálogo si el source es
  // un select. El usuario elige y solo entonces se escribe el
  // `relevant`. Sin esto, hoy escribíamos siempre `${X} != ''` directo,
  // lo cual era cómodo pero pobre.
  const [connectPicker, setConnectPicker] = useState<{
    sourceId: string;
    targetId: string;
    screenX: number;
    screenY: number;
    /** Abierto desde "Editar condición": reemplaza la rama de ese origen (E2). */
    editar?: boolean;
  } | null>(null);
  /** Id del edge que acaba de aparecer — para reproducir la animación
   *  de pulse una sola vez. Limpiamos a los 600ms. */
  const [freshEdgeKey, setFreshEdgeKey] = useState<string | null>(null);
  /** "Condición combinada con O/Y": se dibuja sobre la arista nueva, donde entra a su destino (su tramo medio corre
   *  por el carril de arriba, bajo la barra flotante), no en el deck de arriba encima de otro nodo (E11b). */
  const [insignia, setInsignia] = useState<{ key: string; texto: string } | null>(null);
  /** La leyenda "Cómo leer las flechas" arranca colapsada (solo icono).
   *  El usuario la expande con click. Por defecto colapsada porque la
   *  versión expandida ocupaba demasiado espacio en el lienzo. */
  const [legendOpen, setLegendOpen] = useState(false);

  /** Toasts efímeros para confirmar acciones (crear conexión, editar
   *  condición, etc.). Cada toast se auto-elimina a los ~2.4 s. */
  const [toasts, setToasts] = useState<
    Array<{ id: number; kind: "success" | "info"; text: string }>
  >([]);
  const toastIdRef = useRef(0);
  const pushToast = (text: string, kind: "success" | "info" = "success") => {
    const id = ++toastIdRef.current;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 2400);
  };

  /** Flag temporal: cuando el usuario dispara reset, fit-to-screen, o
   *  un atajo de zoom (no el wheel/pinch continuo), aplicamos una
   *  transición CSS al `transform` del SVG group para que la cámara
   *  haga "ease" al nuevo estado. Se desactiva tras 320ms para que
   *  los gestos continuos sigan respondiendo instantáneamente. */
  const [smoothCamera, setSmoothCamera] = useState(false);
  const triggerSmooth = () => {
    setSmoothCamera(true);
    setTimeout(() => setSmoothCamera(false), 360);
  };

  // Atajos de teclado globales del canvas.
  // Esc → cierra panel/picker abierto; segundo Esc cierra canvas.
  // F   → fit-to-screen.
  // +/= → zoom in.
  // -   → zoom out.
  // 0   → reset zoom 100%.
  // ?   → toggle legenda.
  // E   → expandir todo.
  // C   → colapsar todo.
  // Inputs/textareas no disparan los atajos (se hace skip si focus
  // está en un campo editable).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      const isEditable =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (event.target as HTMLElement | null)?.isContentEditable;
      if (isEditable && event.key !== "Escape") return;
      // Cmd/Ctrl+Z deshace el último drag de card.
      if ((event.metaKey || event.ctrlKey) && event.key === "z" && !event.shiftKey) {
        event.preventDefault();
        undoLastDrag();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.key) {
        case "Escape":
          // Prioridad: cerrar el panel/picker abierto antes que el canvas.
          if (connectPicker) {
            setConnectPicker(null);
          } else if (confirmingDelete) {
            setConfirmingDelete(false);
          } else if (selectedEdgeIdx !== null) {
            setSelectedEdgeIdx(null);
          } else if (selectedId) {
            setSelectedId(null);
          } else if (legendOpen) {
            setLegendOpen(false);
          } else if (!embebido && onClose) {
            onClose();
          }
          event.preventDefault();
          break;
        case "f":
        case "F":
          triggerSmooth();
          fitToScreen();
          event.preventDefault();
          break;
        case "+":
        case "=":
          triggerSmooth();
          zoomEn((z) => z + 0.15);
          event.preventDefault();
          break;
        case "-":
        case "_":
          triggerSmooth();
          zoomEn((z) => z - 0.15);
          event.preventDefault();
          break;
        case "0":
          triggerSmooth();
          setZoom(1);
          setPan({ x: 0, y: 0 });
          event.preventDefault();
          break;
        case "?":
          setLegendOpen((v) => !v);
          event.preventDefault();
          break;
        case "e":
        case "E":
          expandAll();
          event.preventDefault();
          break;
        case "c":
        case "C":
          collapseAll();
          event.preventDefault();
          break;
        case "Delete":
        case "Backspace":
          // Con una relación seleccionada, Supr arma la confirmación de
          // borrado (que se resuelve en el panel). No borra en seco.
          if (!readOnly && onSetRelevant && selectedEdgeIdx !== null) {
            setConfirmingDelete(true);
            event.preventDefault();
          }
          break;
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, embebido, connectPicker, selectedEdgeIdx, selectedId, legendOpen, confirmingDelete, readOnly, onSetRelevant]);

  // La confirmación de borrado no debe sobrevivir a un cambio de
  // relación seleccionada (o a cerrar el panel).
  useEffect(() => {
    setConfirmingDelete(false);
  }, [selectedEdgeIdx]);


  // Reset al abrir. Si se llega con `foco` (un enlace desde otra pestaña), la selección se conserva: antes el reset la
  // borraba en el mismo ciclo y el detalle no se abría (S11).
  useEffect(() => {
    if (open) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSelectedId(seleccionFila != null ? `q:${seleccionFila}` : null);
      setExpandedSections(new Set());
      setNodePositions(new Map());
      setSnapToGrid(false);
      setPositionHistory([]);
      setConnectPicker(null);
      setFreshEdgeKey(null);
      setLegendOpen(false);
      setSelectedEdgeIdx(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // El grafo y su layout pueden ser caros para formularios grandes (RMS:
  // 4 niveles × 59 catálogos). Solo los calculamos cuando el canvas está
  // abierto — antes corría siempre que cambiaba structure/catalogs y
  // congelaba el editor incluso sin abrir el mapa.
  const graph = useMemo(() => {
    if (!open || !structure) return null;
    return buildLogicGraph(structure, catalogs);
  }, [open, structure, catalogs]);

  // El nodo elegido dentro de secciones plegadas las despliega: un `foco` a EDU05 lo deja a la vista (S11).
  useEffect(() => {
    if (!graph || !selectedId) return;
    const faltan = seccionesQueContienen(graph.rootNodes, selectedId).filter((id) => !expandedSections.has(id));
    if (faltan.length) setExpandedSections((prev) => new Set([...prev, ...faltan]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, selectedId]);

  const layout = useMemo(() => {
    if (!open || !graph) return null;
    return layoutLogicGraph(graph, expandedSections, nodePositions);
  }, [open, graph, expandedSections, nodePositions]);
  // Al abrir, el mapa entra a un zoom que se lee (camara.ts, hallazgo 5): una vez por apertura y solo sin `foco`,
  // que tiene su propio encuadre.
  const encuadrePendienteRef = useRef(true);
  useEffect(() => {
    if (open) encuadrePendienteRef.current = true;
  }, [open]);
  useEffect(() => {
    if (!encuadrePendienteRef.current || !layout || forma !== "mapa" || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    encuadrePendienteRef.current = false;
    if (selectedId) return;
    // La caja de las tarjetas visibles, no la del layout: el layout reserva alto para las aristas y la fila quedaba a
    // media altura (revisión visual, 2026-12-08).
    const vis = layout.nodes.filter((n) => n.visible);
    const caja = vis.length
      ? (() => {
          const x0 = Math.min(...vis.map((n) => n.x)), y0 = Math.min(...vis.map((n) => n.y));
          return { x: x0, y: y0, ancho: Math.max(...vis.map((n) => n.x + n.width)) - x0, alto: Math.max(...vis.map((n) => n.y + n.height)) - y0 };
        })()
      : { x: 0, y: 0, ancho: layout.width, alto: layout.height };
    const cam = encuadreInicial(cajaConAristas(caja, layout.edges.map((e) => e.path)), { ancho: rect.width, alto: rect.height });
    setZoom(cam.zoom);
    setPan(cam.pan);
    // Solo cuando el layout existe por primera vez tras abrir; el resto de dependencias se lee a propósito del closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, forma]);
  // Lo que se encuadra: el nodo elegido o, si vive en una subsección que el mapa muestra como una tarjeta (solo hay
  // dos niveles), la tarjeta visible más cercana que lo contiene.
  const objetivoEncuadre = useMemo(() => {
    if (!selectedId || !layout || !graph) return null;
    const candidatos = [selectedId, ...seccionesQueContienen(graph.rootNodes, selectedId).reverse()];
    return candidatos.find((id) => layout.nodes.some((nd) => nd.node.id === id && nd.visible)) ?? null;
  }, [selectedId, layout, graph]);

  // Al seleccionar un nodo, si su card no se ve completa —fuera del lienzo o
  // bajo el panel del nodo, que se superpone arriba a la derecha—, el lienzo
  // se desplaza lo justo para dejarla entera a la izquierda del panel, con
  // aire. Si ya se ve, no se mueve (`encuadreNodo.ts`).
  useEffect(() => {
    if (!objetivoEncuadre || !layout || !svgRef.current) return;
    const n = layout.nodes.find((nd) => nd.node.id === objetivoEncuadre && nd.visible);
    if (!n) return;
    const rect = svgRef.current.getBoundingClientRect();
    const panel = svgRef.current.closest(".pulso-graph-body")?.querySelector(".pulso-graph-detail");
    const panelIzq = panel ? panel.getBoundingClientRect().left - rect.left : rect.width;
    const nodo = { x: n.x * zoom + pan.x, y: n.y * zoom + pan.y, ancho: n.width * zoom, alto: Math.min(n.height, 88) * zoom };
    const mover = desplazamientoParaMostrar(nodo, { x: 0, y: 0, ancho: Math.max(0, panelIzq), alto: rect.height }, 40);
    if (mover) {
      triggerSmooth();
      setPan((p) => ({ x: p.x + mover.dx, y: p.y + mover.dy }));
    }
    // Solo al cambiar la selección (o cuando el nodo pasa a verse, al desplegar su sección): pan/zoom se leen del
    // closure actual a propósito (no queremos re-centrar en cada pan).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, objetivoEncuadre]);

  // Al elegir una flecha, su panel se abre a la derecha sobre el lienzo. Si el punto de la flecha que se eligió queda
  // debajo del panel, el lienzo se corre lo justo para dejarlo a la vista; si ya se ve, no se mueve (Gonzalo,
  // 2026-12-02: "¿por qué cuando le doy clic a una flecha salta para el costado?").
  useEffect(() => {
    if (selectedEdgeIdx === null || !layout || !svgRef.current) return;
    const elegida = layout.edges[selectedEdgeIdx];
    if (!elegida) return;
    const rect = svgRef.current.getBoundingClientRect();
    const panel = svgRef.current.closest(".pulso-graph-body")?.querySelector(".pulso-graph-edge-panel");
    const panelIzq = panel ? panel.getBoundingClientRect().left - rect.left : rect.width;
    const punto = { x: elegida.midX * zoom + pan.x, y: elegida.midY * zoom + pan.y, ancho: 1, alto: 1 };
    const mover = desplazamientoParaMostrar(punto, { x: 0, y: 0, ancho: Math.max(0, panelIzq), alto: rect.height }, 48);
    if (mover) {
      triggerSmooth();
      setPan((p) => ({ x: p.x + mover.dx, y: p.y + mover.dy }));
    }
    // Solo al elegir otra flecha; pan/zoom se leen del closure a propósito, como en el encuadre del nodo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEdgeIdx]);

  /** Lookup para resolver `${X} = 'code'` → `'label legible'` usando
   *  el catálogo de la pregunta X. Memo para no recalcular en cada
   *  render. */
  /** `${x}` dentro de las etiquetas que cita una lectura: "[Etiqueta corta]", nunca crudo (E11b). */
  const lectorRefs = useMemo<LectorReferencias>(() => {
    const etiquetas = new Map((structure?.outline ?? []).map((n) => [n.name, n.label] as const));
    return { etiquetaDe: (n) => etiquetas.get(n) };
  }, [structure]);

  const labelLookup = useMemo<LabelLookup>(() => {
    if (!structure) return () => null;
    return (varName: string, code: string) => {
      // Encuentra la pregunta por name.
      let listName: string | null = null;
      for (const node of structure.byRow.values()) {
        if (node.name === varName) {
          listName = node.typeInfo?.listName ?? null;
          break;
        }
      }
      if (!listName) return null;
      const catalog = catalogs.find((c) => c.listName === listName);
      if (!catalog) return null;
      const item = catalog.items.find((it) => it.name === code);
      return item?.label ?? null;
    };
  }, [structure, catalogs]);

  const alcance = useMemo(() => alcanceDelMapa(structure, catalogs), [structure, catalogs]);

  /** Lookup para resolver el `name` interno de una variable (`q0027`)
   *  a su prompt humano (`¿Qué actividades laborales realiza?...`).
   *  En la narrativa de relación lógica mostramos `prompt (name)` para
   *  que el usuario reconozca la pregunta sin perder la referencia
   *  técnica del XLSForm. */
  const varTitleLookup = useMemo<VarTitleLookup>(() => {
    if (!structure) return () => null;
    const map = new Map<string, string>();
    for (const node of structure.byRow.values()) {
      if (!node.name) continue;
      const title = node.label?.trim();
      if (title) map.set(node.name, title);
    }
    return (varName: string) => map.get(varName) ?? null;
  }, [structure]);

  /** Lookup que resuelve el `name` a una referencia CORTA tipo "P1" para
   *  el chip compacto sobre el edge. Si el name no sigue el patrón pN, cae
   *  al name crudo. */
  const refLookup = useMemo<VarTitleLookup>(() => {
    return (varName: string) => nameToRef(varName) ?? varName;
  }, []);

  /** Lectura en español del motor (la misma del riel y las pestañas); lo que no sabe leer se dice técnico. */
  const humanize = (expr: string): string =>
    lecturaPlana(lecturaDelMapa(expr, alcance, () => humanizeRelevantWithLabels(expr, labelLookup, varTitleLookup)), lectorRefs);

  /** Versión compacta para el chip sobre el edge: referencias cortas
   *  (P1) + labels de opción, en una línea y truncada. */
  const compactCondition = (expr: string): string => {
    const s = conteoEnPalabras(humanizeRelevantWithLabels(expr, labelLookup, refLookup, true))
      // Quita las comillas simples alrededor de los valores: en un chip
      // compacto "P1 = Sí" se lee mejor que "P1 = 'Sí'".
      .replace(/'([^']*)'/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
    return s.length > 52 ? `${s.slice(0, 52)}…` : s;
  };
  const nodeKindLabel = (node: GraphNode): string =>
    node.kind === "section" ? "Sección" : "Pregunta";

  // Set de IDs relacionados con la selección (vecinos directos in/out).
  const relatedIds = useMemo(() => {
    if (!selectedId || !layout) return null;
    const set = new Set<string>([selectedId]);
    for (const e of layout.edges) {
      if (e.edge.source === selectedId) set.add(e.edge.target);
      if (e.edge.target === selectedId) set.add(e.edge.source);
    }
    return set;
  }, [selectedId, layout]);

  // Cuántas relaciones lógicas toca cada nodo (por ids RESUELTOS: cuando
  // una sección está colapsada, sus edges internos se resuelven a la
  // sección). Se usa para el contador de una sección colapsada. Los edges
  // internos a un mismo nodo colapsado (ambos extremos resueltos a él) no
  // cuentan — no entran ni salen. DEBE ir con el resto de hooks, antes del
  // early return `if (!open)`.
  // M3: reglas internas por sección (plegadas no se dibujan) y qué desplegar para verlas.
  const internas = useMemo(() => (graph ? reglasInternas(graph) : null), [graph]);

  const relationCountById = useMemo(() => conteoDeRelaciones(layout?.edges ?? []), [layout]);

  // React registra `onWheel` como listener PASIVO: su preventDefault() no
  // hacía nada, así que el pellizco hacía zoom a la página entera y el
  // desplazamiento movía la página además del lienzo. Va nativo, no pasivo.
  // Los hooks viven ANTES del retorno temprano: debajo romperían su orden.
  const onWheelRef = useRef<(event: WheelEvent) => void>(() => undefined);
  useEffect(() => {
    if (!open) return;
    const svg = svgRef.current;
    if (!svg) return;
    const handler = (event: WheelEvent) => onWheelRef.current(event);
    svg.addEventListener("wheel", handler, { passive: false });
    return () => svg.removeEventListener("wheel", handler);
  }, [open]);

  if (!open) return null;

  // Destinos INVÁLIDOS mientras se arrastra una conexión desde `edgeDraft`:
  // el propio origen + todos sus ancestros (nodos de los que el origen ya
  // depende, transitivamente). Conectar el origen a un ancestro crearía un
  // ciclo de visibilidad. Se calcula sobre ids RESUELTOS (coinciden con lo
  // que devuelve `findNodeUnderCursor`, que puede ser una sección colapsada).
  const connectInvalidIds: Set<string> | null =
    edgeDraft && layout
      ? (() => {
          const invalid = new Set<string>([edgeDraft.sourceId]);
          const upstream = new Map<string, string[]>();
          for (const e of layout.edges) {
            const s = e.resolvedSourceId;
            const t = e.resolvedTargetId;
            if (s === t) continue;
            const arr = upstream.get(t);
            if (arr) arr.push(s);
            else upstream.set(t, [s]);
          }
          const stack = [edgeDraft.sourceId];
          while (stack.length) {
            const cur = stack.pop()!;
            for (const up of upstream.get(cur) ?? []) {
              if (!invalid.has(up)) {
                invalid.add(up);
                stack.push(up);
              }
            }
          }
          return invalid;
        })()
      : null;

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const findNodeUnderCursor = (
    clientX: number,
    clientY: number,
    sourceId: string,
  ) => {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const nodeEl = el.closest("[data-graph-node-id]") as HTMLElement | null;
    if (!nodeEl) return null;
    const id = nodeEl.getAttribute("data-graph-node-id");
    if (!id || id === sourceId) return null;
    // Bloquear destinos que crearían un ciclo (el origen ya depende de
    // ellos, directa o transitivamente).
    if (connectInvalidIds?.has(id)) return null;
    // Una sección EXPANDIDA es un contenedor que envuelve sus preguntas:
    // su rect ocupa todo el alto. Solo debe ser destino válido por su
    // HEADER (banda superior), no por el borde/cuerpo que rodea a las
    // preguntas — si no, pasar cerca del contorno "conectaba con la
    // sección" sin querer. Fuera del header, no hay destino.
    if (expandedSections.has(id)) {
      const SECTION_HEADER_PX = 88; // = COLLAPSED_HEIGHT del GraphNodeCard
      const r = nodeEl.getBoundingClientRect();
      if (clientY - r.top > SECTION_HEADER_PX * zoom) return null;
    }
    return id;
  };

  // Convención de trackpad (Figma, Miro): dos dedos desplazan; el pellizco, Ctrl o ⌘ con la rueda y la rueda
  // discreta acercan. La regla vive en `accionRueda` (camara.ts), con sus tests.
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const accion = accionRueda(event);
    const rect = svgRef.current?.getBoundingClientRect();
    const cursor = rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : undefined;
    if (accion.tipo === "pan") {
      // Two-finger drag → pan (siguiendo el cursor, no invertido).
      setPan((p) => ({ x: p.x - event.deltaX, y: p.y - event.deltaY }));
      return;
    }
    zoomEn((z) => z * accion.factor, cursor);
  };
  // La rueda se atiende con un listener nativo (ver el efecto de arriba).
  onWheelRef.current = onWheel;
  const onMouseDown = (event: React.MouseEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest(".pulso-graph-node")) return;
    isDraggingRef.current = true;
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };
  const onMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    // Card drag tiene prioridad sobre los demás modos.
    if (cardDragRef.current) {
      const drag = cardDragRef.current;
      const dx = (event.clientX - drag.cursorOriginX) / zoom;
      const dy = (event.clientY - drag.cursorOriginY) / zoom;
      // Detectamos si fue un drag real (>3px) para no consumir el click
      // de selección/expand al soltar.
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      let nextX = drag.cardOriginX + dx;
      let nextY = drag.cardOriginY + dy;
      if (snapToGrid) {
        nextX = Math.round(nextX / SNAP_GRID) * SNAP_GRID;
        nextY = Math.round(nextY / SNAP_GRID) * SNAP_GRID;
      }
      setNodePositions((prev) => {
        const next = new Map(prev);
        next.set(drag.nodeId, { x: nextX, y: nextY });
        return next;
      });
      return;
    }
    if (edgeDraft) {
      const { x, y } = toCanvasCoords(event.clientX, event.clientY);
      setEdgeDraft({ ...edgeDraft, cursorX: x, cursorY: y });
      const target = findNodeUnderCursor(
        event.clientX,
        event.clientY,
        edgeDraft.sourceId,
      );
      setEdgeHoverTargetId(target);
      return;
    }
    if (!isDraggingRef.current) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };
  const onMouseUp = (event: React.MouseEvent<SVGSVGElement>) => {
    if (cardDragRef.current) {
      // Si el usuario solo hizo click sin mover, consideramos selección
      // del nodo (lo manejará el onClick del propio card). Si sí movió,
      // ya quedó la nueva posición persistida en `nodePositions`.
      // Si NO movió, popeamos el snapshot que pusheamos en mouseDown
      // (ese snapshot no aporta nada — no hay cambio que deshacer).
      if (!cardDragRef.current.moved) {
        setPositionHistory((h) => h.slice(0, -1));
      }
      cardDragRef.current = null;
      setDraggingCardId(null);
      return;
    }
    if (edgeDraft) {
      const targetId = findNodeUnderCursor(
        event.clientX,
        event.clientY,
        edgeDraft.sourceId,
      );
      if (targetId && onSetRelevant && graph) {
        // Abrimos el picker en lugar de escribir directamente. El
        // usuario elige la condición exacta (tiene valor, igual a X,
        // distinto de X, o una opción del catálogo si el source es
        // select). Antes la escribíamos `${X} != ''` sin preguntar.
        setConnectPicker({
          sourceId: edgeDraft.sourceId,
          targetId,
          screenX: event.clientX,
          screenY: event.clientY,
        });
      }
      setEdgeDraft(null);
      setEdgeHoverTargetId(null);
      isDraggingRef.current = false;
      return;
    }
    isDraggingRef.current = false;
  };

  /** Inicia el drag de una card. La toolbar siempre lo expone (no hay
   *  un toggle de "modo mover" — siempre se puede arrastrar). */
  const onCardMouseDown = (nodeId: string) => (event: React.MouseEvent) => {
    event.stopPropagation();
    const placed = layout?.nodes.find((n) => n.node.id === nodeId && n.visible);
    if (!placed) return;
    cardDragRef.current = {
      nodeId,
      cardOriginX: placed.x,
      cardOriginY: placed.y,
      cursorOriginX: event.clientX,
      cursorOriginY: event.clientY,
      moved: false,
    };
    setDraggingCardId(nodeId);
    // Snapshot de posiciones ANTES del drag — para Cmd+Z. Si el
    // usuario realmente mueve la card (dx+dy > 3 px), esta entrada
    // se conserva en el history. Si solo es un click, no la conservamos
    // porque no hay "deshacer" relevante.
    setPositionHistory((h) => [...h, new Map(nodePositions)]);
  };
  const onSvgClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest(".pulso-graph-node")) return;
    if ((event.target as Element).closest(".pulso-graph-edge")) return;
    setSelectedId(null);
    setSelectedEdgeIdx(null);
  };

  const onAnchorMouseDown =
    (sourceId: string) => (event: React.MouseEvent) => {
      const { x, y } = toCanvasCoords(event.clientX, event.clientY);
      setEdgeDraft({ sourceId, cursorX: x, cursorY: y });
      setEdgeHoverTargetId(null);
    };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const expandAll = () => {
    if (!graph) return;
    const all = new Set<string>();
    for (const node of graph.byId.values()) {
      if (node.kind === "section") all.add(node.id);
    }
    setExpandedSections(all);
  };
  const collapseAll = () => setExpandedSections(new Set());

  /** Ajusta zoom y pan para que TODOS los bloques visibles entren en
   *  el viewport, dejando un margen de 8% alrededor. Si hay un solo
   *  nodo, lo centra al 100% de zoom. */
  const fitToScreen = () => {
    if (!layout || !svgRef.current) return;
    const visibles = layout.nodes.filter((n) => n.visible);
    if (visibles.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of visibles) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + n.width > maxX) maxX = n.x + n.width;
      if (n.y + n.height > maxY) maxY = n.y + n.height;
    }
    const bbox = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    const rect = svgRef.current.getBoundingClientRect();
    const padding = 0.08; // 8% a cada lado
    const targetZoom = Math.min(
      (rect.width * (1 - padding * 2)) / bbox.w,
      (rect.height * (1 - padding * 2)) / bbox.h,
      2.5,
    );
    const z = Math.max(ZOOM_MIN, targetZoom);
    // Centrar: el centro del bbox * zoom debe quedar en el centro del
    // viewport. pan = viewportCenter - bboxCenter * zoom.
    const bboxCenterX = bbox.x + bbox.w / 2;
    const bboxCenterY = bbox.y + bbox.h / 2;
    const panX = rect.width / 2 - bboxCenterX * z;
    const panY = rect.height / 2 - bboxCenterY * z;
    setZoom(z);
    setPan({ x: panX, y: panY });
  };

  /** Desplaza (sin cambiar el zoom) para dejar el nodo `id` en el centro
   *  del viewport. Para secciones altas, centra su HEADER, no el bloque
   *  entero. */
  // Lookup a "está condicional" para el badge en el header.
  const isConditional = (id: string): boolean => {
    if (!structure) return false;
    const rowIndex = parseInt(id.replace(/^q:/, ""), 10);
    if (isNaN(rowIndex)) return false;
    const builderNode = structure.byRow.get(rowIndex);
    return !!builderNode?.relevant;
  };

  const selectedNode: GraphNode | null = selectedId && graph
    ? graph.byId.get(selectedId) ?? null
    : null;

  const stats = layout
    ? {
        visible: layout.nodes.filter((n) => n.visible).length,
        edges: layout.edges.length,
      }
    : { visible: 0, edges: 0 };


  // En la forma Lista, la cabecera cuenta las reglas de la lista, no los nodos del mapa (E11b).
  const listaReglas = forma === "lista" ? listaLogica(structure) : null;
  const reglasLista = listaReglas ? listaReglas.deSeccion + listaReglas.dePregunta : 0;

  const insigniaArista = insignia
    ? layout?.edges.find((e) => `${e.edge.source}->${e.edge.target}` === insignia.key) ?? null
    : null;

  const fueraDelMapa = graph ? [
    graph.calculosOmitidos > 0 ? `${graph.calculosOmitidos} ${graph.calculosOmitidos === 1 ? "cálculo" : "cálculos"}` : "",
    graph.automaticosOmitidos > 0 ? `${graph.automaticosOmitidos} ${graph.automaticosOmitidos === 1 ? "dato automático" : "datos automáticos"}` : "",
    graph.ocultosOmitidos > 0 ? `${graph.ocultosOmitidos} ${graph.ocultosOmitidos === 1 ? "campo oculto" : "campos ocultos"}` : "",
  ].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " y $1") : "";
  // La cabecera de la pestaña (TabHeading del kit) lleva las cifras del mapa como detalle y los controles a la derecha.
  const detalleMapa = `${forma === "lista" ? `${reglasLista} ${reglasLista === 1 ? "regla" : "reglas"} en el formulario` : `${stats.visible} ${stats.visible === 1 ? "tarjeta" : "tarjetas"}, ${stats.edges} ${stats.edges === 1 ? "relación" : "relaciones"}${fueraDelMapa ? `. Fuera del mapa: ${fueraDelMapa}` : ""}`}${readOnly ? " (solo lectura)" : ""}`;
  const omitidos = graph ? graph.calculosOmitidos + graph.automaticosOmitidos + graph.ocultosOmitidos : 0;
  const chipsMapa = forma === "lista"
    ? [chipConteo("reglas", reglasLista, "regla", "reglas", { rank: 1 })]
    : [
        chipConteo("tarjetas", stats.visible, "tarjeta", "tarjetas", { rank: 1 }),
        chipConteo("relaciones", stats.edges, "relación", "relaciones"),
        ...(omitidos ? [chipConteo("fuera", omitidos, "fuera del mapa", "fuera del mapa", { rank: 3 as const })] : []),
      ];
  const derechaMapa = (
    <>
        {acciones}
        <button
          type="button"
          className="pulso-graph-allbutton"
          onClick={expandAll}
          title="Expandir todas las secciones (E)"
          aria-label="Expandir todo"
        >
          <ChevronsDown size={13} /> <span className="pulso-graph-allbutton__txt">Expandir todo</span>
        </button>
        <button
          type="button"
          className="pulso-graph-allbutton"
          onClick={collapseAll}
          title="Colapsar todas las secciones (C)"
          aria-label="Colapsar todo"
        >
          <ChevronsUp size={13} /> <span className="pulso-graph-allbutton__txt">Colapsar todo</span>
        </button>
        <div
          className="pulso-graph-iconseg"
          role="group"
          aria-label="Zoom y vista"
        >
          <button
            type="button"
            className="pulso-icon"
            onClick={() => {
              triggerSmooth();
              zoomEn((z) => z - 0.15);
            }}
            title="Alejar (-)"
            aria-label="Alejar"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="pulso-icon"
            onClick={() => {
              triggerSmooth();
              zoomEn((z) => z + 0.15);
            }}
            title="Acercar (+)"
            aria-label="Acercar"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="pulso-icon"
            onClick={() => {
              triggerSmooth();
              fitToScreen();
            }}
            title="Ajustar zoom para ver todos los bloques (F)"
            aria-label="Ajustar a la pantalla"
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            className={`pulso-icon ${legendOpen ? "is-on" : ""}`}
            onClick={() => setLegendOpen((v) => !v)}
            title="Leyenda del mapa (?)"
            aria-expanded={legendOpen}
            aria-label="Leyenda del mapa"
          >
            <Info size={14} />
          </button>
        </div>
        {!embebido && onClose && (
          <button
            type="button"
            className="pulso-icon pulso-icon-danger"
            onClick={onClose}
            title="Cerrar (Esc)"
            aria-label="Cerrar"
          >
            <X size={14} />
          </button>
        )}
    </>
  );

  const overlay = (
    <div
      className={`pulso-graph-overlay${embebido ? " is-embebido" : ""}`}
      role={embebido ? "region" : "dialog"}
      aria-label="Mapa de lógica del formulario"
    >
      {embebido ? (
        <CabeceraDePestana
          pestana="logica"
          chips={chipsMapa}
          control={<div className="pulso-graph-header-right">{derechaMapa}</div>}
        />
      ) : (
      <header className="pulso-graph-header">
        <div className="pulso-graph-header-left">
          {!embebido && onClose && (
            <button type="button" className="pulso-graph-back" onClick={onClose}>
              <ChevronLeft size={14} /> {backLabel}
            </button>
          )}
          <div className="pulso-graph-header-title">
            <strong>{title}</strong>
            <span>{detalleMapa}</span>
          </div>
        </div>
        <div className="pulso-graph-header-right">{derechaMapa}</div>
      </header>
      )}

      <div className={`pulso-graph-body ${selectedEdgeIdx !== null ? "has-edge-panel" : ""}${forma === "lista" ? " is-lista" : ""}`}>
        {/* Toolbar flotante estilo Obsidian Canvas: auto-layout, filtro
            de tipos de edge, snap, zoom. Vive sobre el lienzo, fija al
            top-center. Las acciones que rara vez se usan (expandir/
            colapsar todas) siguen en el header del overlay. */}
        <CanvasToolbar
          readOnly={readOnly}
          hasOverrides={nodePositions.size > 0}
          onResetLayout={() => {
            setPositionHistory((h) => [...h, nodePositions]);
            setNodePositions(new Map());
          }}
          snapToGrid={snapToGrid}
          onToggleSnap={() => setSnapToGrid((s) => !s)}
          canUndoDrag={positionHistory.length > 0}
          onUndoDrag={undoLastDrag}
          forma={forma}
          onForma={embebido ? setForma : undefined}
        />
        {forma === "lista" ? (
          <VistaListaLogica
            structure={structure}
            scope={alcance}
            seleccionada={selectedNode?.rowIndex ?? null}
            onElegir={(fila) => setSelectedId(`q:${fila}`)}
          />
        ) : null}

        <svg
          ref={svgRef}
          tabIndex={-1}
          className="pulso-graph-svg"
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onClick={onSvgClick}
        >
          <GraphEdgeMarkers />
          <g
            transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
            style={{
              transformOrigin: "0 0",
              transition: smoothCamera
                // Sin rebote: la curva anterior (…, 1.18) se pasaba y volvía, y al elegir una flecha el mapa
                // "saltaba" (Gonzalo, 2026-12-02).
                ? "transform 280ms cubic-bezier(0.23, 1, 0.32, 1)"
                : "none",
            }}
          >
            {/* Edges primero para que queden detrás de los nodos.
                El filtro de la toolbar ("macro" oculta var↔var, "micro"
                oculta sec↔sec / var→sec) actúa como atenuación —
                nunca eliminamos edges del DOM para que el grafo no
                "pulse" al cambiar el filtro. */}
            {/* Bundle-aware selection: cuando hay un edge seleccionado,
                identificamos su `unitKey` y consideramos seleccionados
                a TODOS los edges con ese mismo unitKey (representan la
                misma condición lógica que se desbranda a varios
                targets — son una sola flecha conceptual). Click en
                cualquiera de las ramas resalta el bundle entero. */}
            {(() => null)()}
            {layout?.edges.map((edge, idx) => {
              const selectedUnitKey =
                selectedEdgeIdx !== null
                  ? layout.edges[selectedEdgeIdx]?.unitKey ?? null
                  : null;
              // Aislamiento on-click: cuando el usuario selecciona una
              // rama, dim a TODO lo que NO es del mismo bundle. Edges
              // del mismo bundle (mismo unitKey) se quedan brillando
              // juntos.
              const inSelectedBundle =
                selectedUnitKey !== null && edge.unitKey === selectedUnitKey;
              const isClickIsolated =
                selectedUnitKey !== null && !inSelectedBundle;
              const isHL =
                inSelectedBundle ||
                (!!selectedId &&
                  (edge.edge.source === selectedId ||
                    edge.edge.target === selectedId));
              const isHovered = hoveredEdgeIdx === idx;
              const isDM = isClickIsolated;
              // El color del edge se deriva del `relevant` del target
              // — todos los edges que llegan al mismo target comparten
              // expresión y por ende color. Cuando varios edges
              // convergen al mismo nodo, sus anchors ya están
              // distribuidos en `autoLayout` (anchorOffset).
              const targetRelevant =
                graph?.byId.get(edge.edge.target)?.relevantExpression ??
                null;
              const edgeKey = `${edge.edge.source}->${edge.edge.target}`;
              return (
                <GraphEdgeArrow
                  key={`e-${idx}-${edge.edge.source}-${edge.edge.target}`}
                  edge={edge}
                  relevantExpression={targetRelevant}
                  colorIndex={edge.colorIndex}
                  highlighted={isHL || isHovered}
                  dimmed={isDM}
                  justAppeared={freshEdgeKey === edgeKey}
                  appearanceIndex={idx}
                  isSelected={inSelectedBundle}
                  leaving={deletingUnitKey !== null && edge.unitKey === deletingUnitKey}
                  onHover={(h) => setHoveredEdgeIdx(h ? idx : null)}
                  onClick={() => {
                    // Un clic siempre abre (o deja abierto) el panel de la condición. Antes un segundo clic sobre el
                    // mismo riel lo cerraba, y con varias ramas en un riel el panel "se ocultaba apenas hacía clic"
                    // (Gonzalo, 2026-12-02). Se cierra con la X del panel, Esc o un clic en el fondo.
                    setSelectedEdgeIdx((cur) => {
                      const curUnit = cur === null ? null : layout?.edges[cur]?.unitKey;
                      return curUnit && curUnit === edge.unitKey ? cur : idx;
                    });
                  }}
                />
              );
            })}

            {insignia && insigniaArista ? (
              <foreignObject
                x={insigniaArista.toBBox.x + insigniaArista.toBBox.width / 2 - 90}
                y={insigniaArista.toBBox.y - 40}
                width={180}
                height={28}
                pointerEvents="none"
              >
                <div className="xfg-insignia" role="status">{insignia.texto}</div>
              </foreignObject>
            ) : null}

            {/* (Tooltip de hover eliminado — el detalle de la
                relación ahora se ve en el panel fijo a la derecha
                cuando se hace click en una flecha. Eso permite
                describir la condición de forma narrativa, mostrar
                source y target con sus iconos, y ofrecer botón de
                editar. El panel queda anclado al viewport — no se
                mueve con pan/zoom.) */}

            {/* Nodos: solo los visibles. */}
            {layout?.nodes
              .filter((n) => n.visible)
              .map((laid) => {
                const id = laid.node.id;
                const isSelected = id === selectedId;
                const isHL =
                  !!relatedIds && relatedIds.has(id) && !isSelected;
                const isDraggingFrom = edgeDraft?.sourceId === id;
                const isMarkedTarget =
                  !!edgeDraft &&
                  edgeDraft.sourceId !== id &&
                  edgeHoverTargetId === id;
                // Durante un arrastre de conexión, atenuar los destinos
                // inválidos (origen + sus ancestros) — no se puede soltar ahí.
                const isInvalidTarget =
                  !!edgeDraft &&
                  !isDraggingFrom &&
                  !!connectInvalidIds?.has(id);
                const expanded =
                  laid.node.kind === "section" && expandedSections.has(id);
                return (
                  <GraphNodeCard
                    key={id}
                    zoom={zoom}
                    laid={laid}
                    selected={isSelected}
                    highlighted={isHL}
                    expanded={expanded}
                    isConditional={isConditional(id)}
                    relationCount={relationCountById.get(id) ?? 0}
                    reglasDentro={internas?.porSeccion.get(id) ?? 0}
                    draggingFrom={isDraggingFrom}
                    markedAsTarget={isMarkedTarget}
                    invalidTarget={isInvalidTarget}
                    beingDragged={draggingCardId === id}
                    onClick={() => {
                      // Si veníamos de un drag (moved=true), no
                      // disparamos selección — fue solo reposicionar.
                      if (cardDragRef.current?.moved) return;
                      setSelectedId(id);
                    }}
                    onToggleExpand={
                      laid.node.kind === "section"
                        ? () => toggleSection(id)
                        : undefined
                    }
                    onAnchorMouseDown={
                      // Una sección no tiene respuesta: arrastrar desde ella escribía `${grupo} != ''` (E4).
                      !readOnly && onSetRelevant && laid.node.kind !== "section" ? onAnchorMouseDown(id) : undefined
                    }
                    onCardMouseDown={
                      // Solo las cards top-level (depth === 0) son
                      // movibles. Las preguntas dentro de una sección
                      // expandida se posicionan automáticamente en
                      // función de la sección padre — moverlas
                      // individualmente rompería esa estructura.
                      !readOnly && laid.depth === 0 ? onCardMouseDown(id) : undefined
                    }
                  />
                );
              })}

            {/* Etiqueta de condición del edge activo (seleccionado o en
                hover) — chip al medio del path para leer la condición sin
                abrir el panel. */}
            {(() => {
              // Solo al pasar el mouse: con la flecha elegida la condición ya está, en palabras, en su panel.
              const activeIdx = hoveredEdgeIdx;
              if (activeIdx == null || !layout || !graph) return null;
              const e = layout.edges[activeIdx];
              if (!e) return null;
              const expr = graph.byId.get(e.edge.target)?.relevantExpression;
              const label = expr ? compactCondition(expr) : null;
              if (!label) return null;
              const W = 220;
              const H = 24;
              return (
                <foreignObject
                  x={e.midX - W / 2}
                  y={e.midY - H / 2}
                  width={W}
                  height={H}
                  pointerEvents="none"
                  style={{ overflow: "visible" }}
                >
                  <div className="pulso-graph-edge-label-wrap">
                    <span className="pulso-graph-edge-label" title={label}>
                      {label}
                    </span>
                  </div>
                </foreignObject>
              );
            })()}

            {/* Ghost edge mientras se arrastra. Bezier suave con
                color primary y un círculo "snap" al cursor que indica
                "puedes soltar acá". Si edgeHoverTargetId está set, el
                ghost cambia a verde para confirmar el destino. */}
            {edgeDraft && (() => {
              const sourceLaid = layout?.nodes.find(
                (n) => n.node.id === edgeDraft.sourceId && n.visible,
              );
              if (!sourceLaid) return null;
              const sx = sourceLaid.x + sourceLaid.width;
              const sy = sourceLaid.y + Math.min(sourceLaid.height, 56) / 2;
              const onValidTarget = !!edgeHoverTargetId;
              // Cuando el cursor marca un destino válido, la línea se
              // ANCLA al puerto real del nodo (no al cursor libre): el
              // puerto del lado que mira al origen — izquierdo si el
              // destino está a la derecha, derecho si está a la izquierda.
              const targetLaid = edgeHoverTargetId
                ? layout?.nodes.find(
                    (n) => n.node.id === edgeHoverTargetId && n.visible,
                  )
                : null;
              let tx = edgeDraft.cursorX;
              let ty = edgeDraft.cursorY;
              if (targetLaid) {
                const targetIsRight =
                  targetLaid.x + targetLaid.width / 2 >= sx;
                tx = targetIsRight
                  ? targetLaid.x
                  : targetLaid.x + targetLaid.width;
                ty = targetLaid.y + Math.min(targetLaid.height, 56) / 2;
              }
              // Curva con TANGENTE HORIZONTAL en ambos extremos (estilo
              // React Flow / editores de nodos): el origen sale por su
              // derecha y la entrada se orienta según dónde quedó el destino
              // — desde la izquierda si está a la derecha, desde la derecha
              // si está detrás. El alcance es generoso y crece con la
              // distancia para que se lea como un ARCO limpio (una "C" que
              // entra al puerto), no como una línea recta doblada.
              const dxAbs = Math.abs(tx - sx);
              const dyAbs = Math.abs(ty - sy);
              const reach = Math.max(72, dxAbs * 0.6, dyAbs * 0.45);
              // Entrada "hacia adelante" (desde la izquierda del destino)
              // SOLO cuando el destino está claramente a la derecha del
              // origen; ahí una curva suave tipo S es natural. En cualquier
              // otro caso —destino debajo, arriba, en la misma columna o
              // detrás— ambos controles apuntan a la derecha y la línea
              // bombea a la derecha formando una "C" (⊃) que entra al puerto,
              // en vez de una S. El umbral evita la S en distancias cortas.
              const enterFromLeft = tx > sx + 64;
              const cx1 = sx + reach;
              const cx2 = enterFromLeft ? tx - reach : tx + reach;
              const path = `M ${sx} ${sy} C ${cx1} ${sy}, ${cx2} ${ty}, ${tx} ${ty}`;
              const ghostColor = onValidTarget
                ? "#16a34a"
                : "var(--pulso-primary)";
              return (
                <g pointerEvents="none" className="pulso-graph-ghost-edge">
                  <path
                    d={path}
                    fill="none"
                    stroke={ghostColor}
                    strokeWidth={2.4}
                    strokeDasharray="6 5"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                  {/* Círculo en el cursor — pulsea para indicar
                      "soltar aquí". */}
                  <circle
                    cx={tx}
                    cy={ty}
                    r={onValidTarget ? 8 : 5}
                    fill={ghostColor}
                    fillOpacity={0.18}
                    stroke={ghostColor}
                    strokeWidth={1.5}
                  />
                  <circle cx={tx} cy={ty} r={2.5} fill={ghostColor} />
                </g>
              );
            })()}

          </g>
        </svg>

        {/* Loading state — mientras se computa el grafo o el layout. */}
        {(!graph || !layout) && open && (
          <div className="pulso-graph-loading" aria-live="polite">
            <div className="pulso-graph-loading-spinner" aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 32 32">
                <circle
                  cx="16"
                  cy="16"
                  r="12"
                  fill="none"
                  stroke="rgba(36, 87, 214, 0.15)"
                  strokeWidth="3"
                />
                <circle
                  cx="16"
                  cy="16"
                  r="12"
                  fill="none"
                  stroke="var(--pulso-primary)"
                  strokeWidth="3"
                  strokeDasharray="60 90"
                  strokeLinecap="round"
                  transform="rotate(-90 16 16)"
                >
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="-90 16 16"
                    to="270 16 16"
                    dur="1s"
                    repeatCount="indefinite"
                  />
                </circle>
              </svg>
            </div>
            <span>Calculando el mapa…</span>
          </div>
        )}

        {layout && layout.nodes.length === 0 && (
          <div className="pulso-graph-empty">
            <div className="pulso-graph-empty-icon" aria-hidden="true">
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <circle
                  cx="14"
                  cy="14"
                  r="6"
                  fill="rgba(36, 87, 214, 0.15)"
                  stroke="var(--pulso-primary)"
                  strokeWidth="1.5"
                />
                <circle
                  cx="42"
                  cy="42"
                  r="6"
                  fill="color-mix(in srgb, var(--pulso-module-editor) 15%, transparent)"
                  stroke="var(--pulso-module-editor)"
                  strokeWidth="1.5"
                />
                <path
                  d="M 18 18 L 28 28 L 28 36 L 38 38"
                  fill="none"
                  stroke="var(--pulso-text-soft)"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <strong>Todavía no hay nada que mapear.</strong>
            <p>
              Agrega preguntas o secciones y, cuando alguna use otra para
              mostrarse, validar, calcular o filtrar opciones, la conexión
              aparecerá aquí sola. También puedes
              <strong> arrastrar el círculo</strong> a la derecha de una
              pregunta hasta otra para crear una condición nueva.
            </p>
          </div>
        )}

        {/* Empty state alternativo: hay nodos pero no edges */}
        {/* Mientras se arrastra una relación el aviso se aparta: tapaba la tarjeta de destino (H9, 2026-12-08). */}
        {layout &&
          layout.nodes.length > 0 &&
          layout.edges.length === 0 && !edgeDraft && !connectPicker && (
            <div className="pulso-graph-empty pulso-graph-empty-no-edges">
              {internas && internas.total > 0 ? (
                <>
                  <p>
                    Las reglas de este formulario unen preguntas de una misma sección: con las secciones plegadas
                    no hay flechas entre ellas.
                  </p>
                  <button type="button" className="pulso-graph-empty-accion" onClick={() => {
                    // Despliega y encuadra la primera sección con reglas (en el orden del formulario): la selección
                    // dispara el encuadre de siempre, así las flechas quedan a la vista y no fuera de pantalla.
                    setExpandedSections(new Set(internas.aDesplegar));
                    const primera = [...internas.porSeccion.keys()]
                      .map((id) => graph?.byId.get(id))
                      .filter((nd): nd is NonNullable<typeof nd> => !!nd)
                      .sort((a, b) => a.rowIndex - b.rowIndex)[0];
                    if (primera) setSelectedId(primera.id);
                  }}>
                    Desplegar las secciones con reglas
                  </button>
                </>
              ) : (
                <p>
                  Este formulario aún no tiene condiciones entre preguntas.
                  Despliega una sección y arrastra desde el círculo a la
                  derecha de una pregunta hasta otra pregunta o sección para
                  crear la primera.
                </p>
              )}
            </div>
          )}

        {/* Deck de toasts efímeros — top-right del overlay, fuera del
            SVG y de los paneles de detalle. Cada toast vive ~2.4s. */}
        {(toasts.length > 0 || (insignia && !insigniaArista)) && (
          <div className="pulso-graph-toasts" aria-live="polite">
            {insignia && !insigniaArista ? (
              <div className="pulso-graph-toast pulso-graph-toast-success" role="status">{insignia.texto}</div>
            ) : null}
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pulso-graph-toast pulso-graph-toast-${t.kind}`}
                role="status"
              >
                {t.text}
              </div>
            ))}
          </div>
        )}

        {/* Indicador de zoom flotante (bottom-left). Click para reset
            a 100%. Doble-click → fit-to-screen. */}
        <button
          type="button"
          className="pulso-graph-zoom-indicator"
          title="Clic: 100 %; doble clic: ajustar a la pantalla"
          aria-label={`Zoom ${Math.round(zoom * 100)} %: volver a 100 %`}
          onClick={() => {
            triggerSmooth();
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          onDoubleClick={() => {
            triggerSmooth();
            fitToScreen();
          }}
        >
          {Math.round(zoom * 100)}%
        </button>

        {/* Minimapa (bottom-right): overview de todos los bloques con un
            recuadro del área visible. Click para saltar a esa zona. */}
        {layout && layout.nodes.some((n) => n.visible) && (() => {
          const MM_W = 176;
          const MM_H = 118;
          const PAD = 8;
          const vis = layout.nodes.filter((n) => n.visible);
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (const n of vis) {
            x0 = Math.min(x0, n.x);
            y0 = Math.min(y0, n.y);
            x1 = Math.max(x1, n.x + n.width);
            y1 = Math.max(y1, n.y + n.height);
          }
          const bw = Math.max(1, x1 - x0);
          const bh = Math.max(1, y1 - y0);
          const scale = Math.min((MM_W - 2 * PAD) / bw, (MM_H - 2 * PAD) / bh);
          const ox = PAD + ((MM_W - 2 * PAD) - bw * scale) / 2 - x0 * scale;
          const oy = PAD + ((MM_H - 2 * PAD) - bh * scale) / 2 - y0 * scale;
          const svgEl = svgRef.current;
          const vw = svgEl?.clientWidth ?? 0;
          const vh = svgEl?.clientHeight ?? 0;
          const vx0 = -pan.x / zoom;
          const vy0 = -pan.y / zoom;
          const vpW = (vw / zoom) * scale;
          const vpH = (vh / zoom) * scale;
          const onJump = (event: React.MouseEvent<SVGSVGElement>) => {
            const r = event.currentTarget.getBoundingClientRect();
            const lx = (event.clientX - r.left - ox) / scale;
            const ly = (event.clientY - r.top - oy) / scale;
            triggerSmooth();
            setPan({ x: vw / 2 - lx * zoom, y: vh / 2 - ly * zoom });
          };
          return (
            <div className="pulso-graph-minimap">
            <svg
              width={MM_W}
              height={MM_H}
              onClick={onJump}
              role="img"
              aria-label="Minimapa del lienzo"
              data-clic-delegado="atajo de puntero: el teclado mueve el lienzo con el zoom y el desplazamiento"
            >
              {vis.map((n) => {
                const isSec = n.node.kind === "section";
                return (
                  <rect
                    key={n.node.id}
                    x={n.x * scale + ox}
                    y={n.y * scale + oy}
                    width={Math.max(2, n.width * scale)}
                    height={Math.max(2, n.height * scale)}
                    rx={1.5}
                    fill={isSec ? "color-mix(in srgb, var(--pulso-module-editor) 32%, transparent)" : "rgba(36, 87, 214, 0.30)"}
                  />
                );
              })}
              {vw > 0 && (
                <rect
                  className="pulso-graph-minimap-viewport"
                  x={vx0 * scale + ox}
                  y={vy0 * scale + oy}
                  width={vpW}
                  height={vpH}
                  rx={2}
                  pointerEvents="none"
                />
              )}
            </svg>
            </div>
          );
        })()}

        {/* Picker de condición tras drag-arrow. Aparece anclado al
            cursor donde se soltó la flecha; el usuario elige operador
            (tiene valor / vacío / igual a / distinto de) y opcionalmente
            un valor; al confirmar se escribe el `relevant` y se anima
            la flecha nueva. */}
        {connectPicker && graph && onSetRelevant && (() => {
          const source = graph.byId.get(connectPicker.sourceId);
          const target = graph.byId.get(connectPicker.targetId);
          if (!source || !target) return null;
          return (
            <ConnectionConditionPicker
              source={source}
              target={target}
              screenX={connectPicker.screenX}
              screenY={connectPicker.screenY}
              sourceCatalog={source.catalogContext}
              existingExpression={target.relevantExpression ?? undefined}
              editar={connectPicker.editar}
              leer={humanize}
              area={() => svgRef.current?.getBoundingClientRect() ?? null}
              onCancel={() => setConnectPicker(null)}
              onConfirm={(expression, combiner) => {
                // Nueva conexión: si el destino ya tenía `relevant`, el picker preguntó cómo combinar (Y/O) y la rama
                // no se repite si ya estaba. Editar: la condición reemplaza la rama de este origen (E2).
                const existing = target.relevantExpression?.trim() ?? "";
                const combined = connectPicker.editar
                  ? reemplazarRama(existing, source.name, expression)
                  : combiner
                    ? combinarCondicion(existing, expression, combiner)
                    : expression.trim();
                onSetRelevant(target.rowIndex, combined);
                setFreshEdgeKey(`${source.id}->${target.id}`);
                setConnectPicker(null);
                setTimeout(() => setFreshEdgeKey(null), 700);
                // Toast de confirmación. Texto distinto si fue
                // combinación (Y/O) o creación nueva.
                if (combiner) {
                  const key = `${source.id}->${target.id}`;
                  setInsignia({ key, texto: `Combinada con "${combiner === "and" ? "Y" : "O"}"` });
                  setTimeout(() => setInsignia((v) => (v?.key === key ? null : v)), 2400);
                } else if (existing && existing === combined) {
                  pushToast("La condición ya existía", "info");
                } else {
                  pushToast("Conexión creada");
                }
              }}
            />
          );
        })()}

        {/* Leyenda flotante COLAPSABLE — arranca cerrada (solo el botón
            "?") para no contaminar el lienzo. Al abrir, muestra dos
            secciones:
              · Tipos de relación (color = condición distinta + estilo
                de línea distingue var↔var de sec↔var).
              · Cómo leer las flechas (3 bullets explicativos). */}
        {/* Un solo botón de ayuda: la "i" de la cabecera (hallazgo 7). La leyenda se abre bajo el indicador de zoom y
            la barra flotante, sin taparlos. */}
        {layout && legendOpen && (
          <aside
            className="pulso-graph-legend is-open"
            aria-label="Leyenda del mapa"
          >
            <button
              type="button"
              className="pulso-graph-legend-toggle"
              onClick={() => setLegendOpen(false)}
              title="Cerrar (Esc)"
              aria-label="Cerrar la leyenda"
            >
              <X size={12} />
            </button>
            {(
              <div className="pulso-graph-legend-body">
                {/* === Cabecera con título y subtítulo === */}
                <div className="pulso-graph-legend-head">
                  <strong>Leyenda del mapa</strong>
                  <p>
                    Cada flecha es una <strong>condición de apertura</strong>:
                    una respuesta que muestra u oculta otra pregunta o
                    sección. Las restricciones, los cálculos y los filtros de
                    opciones están en sus pestañas.
                  </p>
                  {/* Demostrador de "mismo color = misma condición": dos
                      trazos del mismo color (una condición compartida) y
                      uno de otro color (condición distinta). */}
                  <div className="pulso-graph-legend-colorkey">
                    <span className="pulso-graph-legend-colorkey-samples" aria-hidden="true">
                      <svg width={40} height={26} viewBox="0 0 40 26">
                        <path d="M 2 7 H 34" stroke="#4E79A7" strokeWidth={2} strokeLinecap="round" markerEnd="url(#pulso-graph-arrow-c-4e79a7)" />
                        <path d="M 2 14 H 34" stroke="#4E79A7" strokeWidth={2} strokeLinecap="round" markerEnd="url(#pulso-graph-arrow-c-4e79a7)" />
                        <path d="M 2 21 H 34" stroke="#F28E2B" strokeWidth={2} strokeLinecap="round" markerEnd="url(#pulso-graph-arrow-c-f28e2b)" />
                      </svg>
                    </span>
                    <span>
                      Mismo <strong>color</strong>, misma condición: dos
                      preguntas con la misma condición comparten color y
                      recorrido.
                    </span>
                  </div>
                </div>

                {/* === Bloque 1: relaciones que abren/cierran SECCIONES === */}
                <div className="pulso-graph-legend-section">
                  <div className="pulso-graph-legend-section-head">
                    <span
                      className="pulso-graph-legend-icon-box"
                      style={{
                        background: "color-mix(in srgb, var(--pulso-module-editor) 10%, transparent)",
                        color: "var(--pulso-module-editor)",
                      }}
                    >
                      <Folder size={14} strokeWidth={2.2} />
                    </span>
                    <div>
                      <strong>Abre una sección</strong>
                      <span>Una respuesta muestra u oculta una sección entera</span>
                    </div>
                  </div>
                  <ul className="pulso-graph-legend-examples">
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 16 L 12 16 L 12 6 L 38 6 L 38 14"
                          fill="none"
                          stroke="#4E79A7"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          markerEnd="url(#pulso-graph-arrow-c-4e79a7)"
                        />
                      </svg>
                      <span>
                        Entra por <strong>arriba</strong> a la tarjeta de la
                        sección
                      </span>
                    </li>
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 4 L 12 4 L 12 14 L 38 14 L 38 6"
                          fill="none"
                          stroke="#B07AA1"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          markerEnd="url(#pulso-graph-arrow-c-b07aa1)"
                        />
                      </svg>
                      <span>
                        Si arriba no hay lugar, entra por
                        <strong> abajo</strong>
                      </span>
                    </li>
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 4 L 24 4 L 24 14 M 24 4 L 38 4 L 38 14"
                          fill="none"
                          stroke="#F28E2B"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>
                        Una condición puede <strong>abrir varias</strong> secciones a
                        la vez
                      </span>
                    </li>
                  </ul>
                </div>

                {/* === Bloque 2: relaciones entre PREGUNTAS === */}
                <div className="pulso-graph-legend-section">
                  <div className="pulso-graph-legend-section-head">
                    <span
                      className="pulso-graph-legend-icon-box"
                      style={{
                        background: "rgba(36, 87, 214, 0.10)",
                        color: "var(--pulso-primary)",
                      }}
                    >
                      <CircleDot size={14} strokeWidth={2.2} />
                    </span>
                    <div>
                      <strong>Abre una pregunta</strong>
                      <span>Una respuesta muestra u oculta otra pregunta</span>
                    </div>
                  </div>
                  <ul className="pulso-graph-legend-examples">
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 10 L 18 10 L 18 6 L 38 6"
                          fill="none"
                          stroke="#59A14F"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          markerEnd="url(#pulso-graph-arrow-c-59a14f)"
                        />
                      </svg>
                      <span>
                        Una respuesta <strong>condiciona</strong> a otra
                        pregunta
                      </span>
                    </li>
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 4 L 38 4 L 38 16"
                          fill="none"
                          stroke="#E15759"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          markerEnd="url(#pulso-graph-arrow-c-e15759)"
                        />
                      </svg>
                      <span>
                        En la misma columna, entra por el
                        <strong> costado</strong>
                      </span>
                    </li>
                    <li>
                      <svg width={48} height={20} aria-hidden="true">
                        <path
                          d="M 2 10 L 24 10 L 24 6 L 38 6"
                          fill="none"
                          stroke="#76B7B2"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          markerEnd="url(#pulso-graph-arrow-c-76b7b2)"
                        />
                      </svg>
                      <span>
                        Entre columnas vecinas, pasa por el
                        <strong> espacio entre tarjetas</strong>
                      </span>
                    </li>
                  </ul>
                </div>

                {/* === Bloque 3: tips de interacción === */}
                <div className="pulso-graph-legend-section">
                  <div className="pulso-graph-legend-section-head">
                    <span
                      className="pulso-graph-legend-icon-box"
                      style={{
                        background: "var(--pulso-surface-2)",
                        color: "var(--pulso-text-soft)",
                      }}
                    >
                      <Info size={14} strokeWidth={2.2} />
                    </span>
                    <div>
                      <strong>Atajos</strong>
                      <span>Ratón, teclado y panel táctil</span>
                    </div>
                  </div>
                  <ul className="pulso-graph-legend-tips">
                    <li>
                      <kbd>Clic</kbd> en una flecha: abre la condición en palabras
                      y permite editarla.
                    </li>
                    <li>
                      <kbd>Clic</kbd> en una tarjeta: abre la pregunta con lo
                      que depende de ella.
                    </li>
                    <li>
                      <kbd>Arrastrar</kbd> el círculo a la derecha de una
                      pregunta: crea una condición nueva. Las preguntas se ven
                      al desplegar su sección.
                    </li>
                    <li>
                      <kbd>Dos dedos</kbd> en el panel táctil: mueven el lienzo.
                      <kbd>Pellizcar</kbd>: acerca o aleja.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </aside>
        )}

        {selectedNode && (
          <DetalleNodo
            node={selectedNode}
            graph={graph}
            aristas={layout?.edges ?? []}
            humanize={humanize}
            onElegir={setSelectedId}
            onCerrar={() => setSelectedId(null)}
            onEditar={onEditarEnConstructor}
          />
        )}

        {/* Panel de RELACIÓN LÓGICA — bundle-aware.
            Cuando se selecciona una flecha, identificamos TODOS los
            edges del mismo bundle (mismo `unitKey`) y mostramos la
            relación lógica COMPLETA: todas las sources que originan
            la condición + todos los targets a los que desemboca.
            Conceptualmente es UNA SOLA flecha que se desbranda — el
            panel lo refleja así con secciones "Origen(es)" + "Destino(s)".
            Vive en posición fija, no se mueve con pan/zoom. */}
        {selectedEdgeIdx !== null && layout && graph && (() => {
          const clickedEdge = layout.edges[selectedEdgeIdx];
          if (!clickedEdge) return null;
          // Recolectar TODOS los edges del bundle.
          const bundleEdges = layout.edges.filter(
            (e) => e.unitKey === clickedEdge.unitKey,
          );
          if (bundleEdges.length === 0) return null;
          // Sources/targets únicos por ID RESUELTO (no el original).
          // Cuando una sección está colapsada, los edges a sus
          // preguntas internas se resuelven a la sección. Usar los
          // IDs originales mostraría preguntas que no son visibles
          // en el lienzo (bug reportado: "p29 aparecía en destinos
          // cuando ACCESIBILIDAD estaba colapsada").
          const seenSrc = new Set<string>();
          const sources: GraphNode[] = [];
          for (const e of bundleEdges) {
            if (seenSrc.has(e.resolvedSourceId)) continue;
            seenSrc.add(e.resolvedSourceId);
            const node = graph.byId.get(e.resolvedSourceId);
            if (node) sources.push(node);
          }
          const seenTgt = new Set<string>();
          const targets: GraphNode[] = [];
          for (const e of bundleEdges) {
            if (seenTgt.has(e.resolvedTargetId)) continue;
            seenTgt.add(e.resolvedTargetId);
            const node = graph.byId.get(e.resolvedTargetId);
            if (node) targets.push(node);
          }
          if (sources.length === 0 || targets.length === 0) return null;
          // La expresión es la del target (todos los targets del
          // bundle comparten expresión por definición).
          const expr = targets[0]!.relevantExpression ?? "";
          const conditionGroups = splitLogicalGroups(expr);
          const hasAlternatives = conditionGroups.length > 1;
          const hasConjunctions = conditionGroups.some((group) => group.length > 1);
          // Verbo según los targets: si todos son secciones, "abre
          // la(s) sección(es)"; si todos son preguntas, "muestra
          // la(s) pregunta(s)"; si mixto, "habilita".
          const allSections = targets.every((t) => t.kind === "section");
          const allQuestions = targets.every((t) => t.kind === "question");
          const verb = allSections
            ? targets.length === 1
              ? "abre la sección"
              : "abren las secciones"
            : allQuestions
              ? targets.length === 1
                ? "muestra la pregunta"
                : "muestran las preguntas"
              : "habilitan";
          return (
            <aside className="pulso-graph-edge-panel">
              <header>
                <span className="pulso-graph-edge-panel-eyebrow">
                  Relación lógica
                  {bundleEdges.length > 1 && (
                    <span className="pulso-graph-edge-panel-bundle-count">
                      {" ("}
                      {bundleEdges.length} ramas)
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  className="pulso-icon"
                  onClick={() => setSelectedEdgeIdx(null)}
                  title="Cerrar (Esc)"
                  aria-label="Cerrar"
                >
                  <X size={12} />
                </button>
              </header>

              {/* Bloque ORIGEN(ES) — uno o varios sources. */}
              <div className="pulso-graph-edge-panel-block">
                <span className="pulso-graph-edge-panel-block-label">
                  {sources.length === 1 ? "Origen" : "Orígenes"}
                </span>
                <div className="pulso-graph-edge-panel-cards">
                  {sources.map((src) => (
                    <div
                      key={src.id}
                      className={`pulso-graph-edge-panel-card pulso-graph-edge-panel-card-${src.kind}`}
                    >
                      <span className="pulso-graph-edge-panel-card-icon">
                        {src.kind === "section" ? (
                          <Folder size={14} />
                        ) : (
                          <CircleDot size={14} />
                        )}
                      </span>
                      <div className="pulso-graph-edge-panel-card-text">
                        <strong title={nodeDisplayName(src)}>
                          {nodeDisplayName(src)}
                        </strong>
                        <code>
                          {nodeKindLabel(src)}
                          {nodeDisplayName(src) !== src.name && (
                            <> ({src.name})</>
                          )}
                        </code>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pulso-graph-edge-panel-condition">
                <span className="pulso-graph-edge-panel-condition-title">
                  Condición para mostrar
                </span>
                <div className="pulso-graph-edge-panel-condition-list">
                  {conditionGroups.map((group, groupIdx) => (
                    <div
                      key={`condition-group-${groupIdx}`}
                      className="pulso-graph-edge-panel-condition-group"
                    >
                      {groupIdx > 0 && (
                        <div className="pulso-graph-edge-panel-condition-or">
                          <span>
                            O
                          </span>
                          <em>también se muestra si</em>
                        </div>
                      )}
                      <div className="pulso-graph-edge-panel-condition-card">
                        {group.length > 1 && (
                          <div className="pulso-graph-edge-panel-condition-card-head">
                            <span>Todas estas condiciones</span>
                            <strong>Y</strong>
                          </div>
                        )}
                        <div className="pulso-graph-edge-panel-condition-rows">
                          {group.map((rawCondition, idx) => {
                            const nestedOrParts = splitTopLevelLogical(
                              stripOuterParens(rawCondition),
                              "or",
                            );
                            const hasNestedOr = nestedOrParts.length > 1;
                            const sameQuestionOptions = hasNestedOr
                              ? summarizeSameVariableOptions(
                                  nestedOrParts,
                                  labelLookup,
                                  varTitleLookup,
                                )
                              : null;
                            return (
                              <div
                                key={`${rawCondition}-${idx}`}
                                className={`pulso-graph-edge-panel-condition-row ${hasNestedOr ? "has-nested-or" : ""}`}
                              >
                                {idx > 0 && (
                                  <span className="pulso-graph-edge-panel-condition-join is-and">
                                    Y
                                  </span>
                                )}
                                {hasNestedOr ? (
                                  <div className="pulso-graph-edge-panel-nested-or">
                                    {sameQuestionOptions ? (
                                      <>
                                        <div className="pulso-graph-edge-panel-nested-question">
                                          <strong>{sameQuestionOptions.title}</strong>
                                          <code>{sameQuestionOptions.varName}</code>
                                          <span>{sameQuestionOptions.operatorLabel} cualquiera de estas opciones</span>
                                        </div>
                                        <div className="pulso-graph-edge-panel-option-grid">
                                          {sameQuestionOptions.options.map((option, optionIdx) => (
                                            <span
                                              key={`${option}-${optionIdx}`}
                                              className="pulso-graph-edge-panel-option-chip"
                                            >
                                              {optionIdx > 0 && <em>O</em>}
                                              {option}
                                            </span>
                                          ))}
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div className="pulso-graph-edge-panel-nested-or-head">
                                          <span>Alguna de estas opciones</span>
                                          <strong>O</strong>
                                        </div>
                                        <div className="pulso-graph-edge-panel-nested-or-list">
                                          {nestedOrParts.map((part, partIdx) => (
                                            <div
                                              key={`${part}-${partIdx}`}
                                              className="pulso-graph-edge-panel-nested-or-item"
                                            >
                                              {partIdx > 0 && (
                                                <span className="pulso-graph-edge-panel-condition-join is-or">
                                                  O
                                                </span>
                                              )}
                                              <span>{humanize(part)}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                ) : (
                                  <span>{humanize(rawCondition)}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="pulso-graph-edge-panel-narrative">
                  Si se cumple{" "}
                  {hasAlternatives
                    ? "cualquiera de estos grupos"
                    : hasConjunctions
                      ? "todo este grupo"
                      : "esta condición"}
                  {", "}
                  <strong>{verb}</strong>.
                </p>
              </div>

              {/* Bloque DESTINO(S) — todos los targets del bundle. */}
              <div className="pulso-graph-edge-panel-block">
                <span className="pulso-graph-edge-panel-block-label">
                  {targets.length === 1
                    ? "Destino"
                    : `${targets.length} destinos`}
                </span>
                <div className="pulso-graph-edge-panel-cards">
                  {targets.map((tgt) => (
                    <button
                      key={tgt.id}
                      type="button"
                      className={`pulso-graph-edge-panel-card pulso-graph-edge-panel-card-${tgt.kind} pulso-graph-edge-panel-card-clickable`}
                      onClick={() => setSelectedId(tgt.id)}
                      title={`Ver detalle de ${tgt.name}`}
                    >
                      <span className="pulso-graph-edge-panel-card-icon">
                        {tgt.kind === "section" ? (
                          <Folder size={14} />
                        ) : (
                          <CircleDot size={14} />
                        )}
                      </span>
                      <div className="pulso-graph-edge-panel-card-text">
                        <strong title={nodeDisplayName(tgt)}>
                          {nodeDisplayName(tgt)}
                        </strong>
                        <code>
                          {nodeKindLabel(tgt)}
                          {nodeDisplayName(tgt) !== tgt.name && (
                            <> ({tgt.name})</>
                          )}
                        </code>
                      </div>
                      <span
                        className="pulso-graph-edge-panel-card-chevron"
                        aria-hidden="true"
                      >
                        <ChevronRight size={15} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Acciones */}
              {onSetRelevant && (() => {
                // Filas de destino REALES cuya visibilidad se borra (las
                // preguntas que llevan el `relevant`), no las resueltas a
                // la sección colapsada.
                // Eliminar quita SOLO las partes de la condición que citan al origen de esta flecha (E3): en una
                // condición compuesta las demás ramas quedan.
                const nuevaPorFila = new Map<number, string>();
                for (const e of bundleEdges) {
                  const tgt = graph.byId.get(e.edge.target);
                  const src = graph.byId.get(e.edge.source);
                  if (!tgt || typeof tgt.rowIndex !== "number" || !src) continue;
                  const actual = nuevaPorFila.get(tgt.rowIndex) ?? tgt.relevantExpression ?? "";
                  nuevaPorFila.set(tgt.rowIndex, quitarRama(actual, src.name));
                }
                const deleteRows = [...nuevaPorFila.keys()];
                const doDelete = () => {
                  // Cierra el panel y desvanece el bundle; el borrado real
                  // ocurre tras la animación para que no desaparezca en seco.
                  setConfirmingDelete(false);
                  setSelectedEdgeIdx(null);
                  setDeletingUnitKey(clickedEdge.unitKey);
                  window.setTimeout(() => {
                    nuevaPorFila.forEach((expr, row) => onSetRelevant(row, expr));
                    setDeletingUnitKey(null);
                    pushToast(nuevaPorFila.size === 1 ? "Condición quitada" : `Condición quitada de ${nuevaPorFila.size} destinos`);
                  }, 220);
                };
                if (confirmingDelete) {
                  return (
                    <div className="pulso-graph-edge-panel-confirm" role="alertdialog">
                      <span className="pulso-graph-edge-panel-confirm-text">
                        Se quitará esta condición de{" "}
                        <strong>
                          {deleteRows.length}{" "}
                          {deleteRows.length === 1 ? "destino" : "destinos"}
                        </strong>
                        .{" "}
                        {[...nuevaPorFila.values()].every((e) => !e)
                          ? "El elemento pasará a mostrarse siempre."
                          : "Las demás condiciones del destino se mantienen."}
                      </span>
                      <div className="pulso-graph-edge-panel-confirm-actions">
                        <button
                          type="button"
                          className="pulso-graph-edge-panel-btn"
                          onClick={() => setConfirmingDelete(false)}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="pulso-graph-edge-panel-btn is-danger"
                          onClick={doDelete}
                        >
                          <Trash2 size={12} /> Sí, eliminar
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="pulso-graph-edge-panel-actions">
                    <button
                      type="button"
                      className="pulso-graph-edge-panel-btn"
                      onClick={() => {
                        // Reabre el picker sobre el target del edge
                        // clicado. La nueva condición REEMPLAZA la
                        // existente para ese target específico — para
                        // editar otra rama el usuario debe seleccionarla.
                        const clickedTgt = graph.byId.get(
                          clickedEdge.edge.target,
                        );
                        const clickedSrc = graph.byId.get(
                          clickedEdge.edge.source,
                        );
                        if (!clickedTgt || !clickedSrc) return;
                        const rect =
                          svgRef.current?.getBoundingClientRect();
                        setConnectPicker({
                          sourceId: clickedSrc.id,
                          targetId: clickedTgt.id,
                          screenX: (rect?.left ?? 0) + (rect?.width ?? 600) / 2,
                          screenY: (rect?.top ?? 0) + 100,
                          editar: true,
                        });
                        setSelectedEdgeIdx(null);
                      }}
                    >
                      <Pencil size={12} /> Editar condición
                    </button>
                    <button
                      type="button"
                      className="pulso-graph-edge-panel-btn is-danger"
                      onClick={() => setConfirmingDelete(true)}
                      title="Eliminar esta relación (Supr)"
                    >
                      <Trash2 size={12} /> Eliminar
                    </button>
                  </div>
                );
              })()}
            </aside>
          );
        })()}
      </div>
    </div>
  );

  return embebido ? overlay : createPortal(overlay, document.body);
}

// ─────────────────────────────────────────────────────────────────────
// Helpers locales — humanización de expresiones + geometría de edges
// ─────────────────────────────────────────────────────────────────────

/**
 * Agrupa condiciones en la forma que un usuario no técnico espera:
 *   grupo 1: A Y B
 *   O
 *   grupo 2: C
 *
 * No intenta ser un parser ODK completo; solo separa `or`/`and` de
 * primer nivel respetando paréntesis y comillas. Si la expresión es
 * rara, devuelve el texto entero como un solo grupo.
 */
