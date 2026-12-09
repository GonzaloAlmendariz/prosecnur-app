// =============================================================================
// canvas-graph/buildGraph.ts — del workbook al grafo de lógica
// =============================================================================
// El canvas Obsidian-style resume dependencias lógicas del XLSForm:
// aparición (`relevant`), validación (`constraint`), cálculos
// (`calculation`) y filtros de listas (`choice_filter`). Las listas no
// son nodos independientes: se leen como contexto inline de las preguntas
// select para mantener el mapa enfocado en relaciones entre bloques.
//
// Modelo del grafo (rediseño post-feedback):
//
//   * Solo dos tipos de node:
//       - "section"  — begin_group / begin_repeat. Tiene `children` con las
//                      preguntas (y sub-secciones) que viven adentro.
//       - "question" — pregunta normal o calculate / note. Si es select_one
//                      o select_multiple guardamos `catalogContext` con el
//                      nombre y conteo del catálogo, para mostrarlo INLINE
//                      dentro de la card. NO hay nodo separado para catálogos.
//
//   * Cuatro capas de edge:
//       - "depends-on"       — B condiciona la aparición de A.
//       - "constrained-by"   — A se valida usando B.
//       - "calculated-from"  — A se calcula usando B.
//       - "choice-filter"    — A filtra sus opciones usando B.
//
// El grafo es derivado puro (función del workbook + index). Mismo input
// → mismo output.
// =============================================================================

import { esMetadato } from "../kit/tiposPregunta";
import { definicionRol } from "../ocultos/modeloOcultos";
import type { BuilderStructure, CatalogSummary, ChoiceItem } from "../types";
import { resumenDeVueltas } from "../canvas/ficha/resumenVueltas";
import { collectRefs, parseExpression } from "../logic";
import { textoPreguntaPlano } from "../helpers/markdownPregunta";

export type GraphNodeKind = "question" | "section";

/**
 * Contexto compacto del catálogo asignado a una pregunta select. Se
 * dibuja como mini-chip dentro de la card de la pregunta (sin que sea
 * un nodo separado del grafo).
 */
export type CatalogContext = {
  listName: string;
  itemCount: number;
  /** Hasta 5 opciones para mostrar como pista en la card; el resto se
   *  resume en "+ N más". */
  preview: ChoiceItem[];
  /** Lista COMPLETA de opciones. La usa el picker de condición del mapa
   *  para ofrecer un combobox con búsqueda — antes solo veía `preview`
   *  (5 items) y las listas largas quedaban truncadas e inelegibles. */
  items: ChoiceItem[];
};

export type GraphNode = {
  /** Identificador único del nodo. `q:<rowIndex>` para preguntas y
   *  secciones — la única forma posible ahora que los catálogos no son
   *  nodos. */
  id: string;
  kind: GraphNodeKind;
  /** Nombre técnico (campo `name` del XLSForm). Único en el survey y se
   *  usa en expresiones ODK como `${name}`. */
  name: string;
  /** Texto visible del nodo (label de la pregunta / nombre de la sección). */
  title: string;
  /** Texto secundario que se muestra debajo del título. Para preguntas
   *  es el `name`; para secciones es `<name> · N preguntas dentro`. */
  subtitle: string;
  /** Tipo XLSForm. Para secciones: `begin_group` / `begin_repeat`.
   *  Para preguntas: `text`, `select_one`, `integer`, etc. */
  baseType: string;
  /** rowIndex original del survey — para que el canvas pueda saltar al
   *  inspector al click. */
  rowIndex: number;
  /** Para secciones: lista de hijos (preguntas y sub-secciones). Vacía
   *  si la sección no tiene contenido todavía. */
  children: GraphNode[];
  /** Para preguntas select_one / select_multiple: contexto del catálogo
   *  asignado, para mostrarlo inline en la card. */
  catalogContext?: CatalogContext;
  /** Color pastel HSL determinístico de la sección a la que pertenece
   *  el nodo (igual que `PreguntasPanel.tsx` en el módulo de carga).
   *  Para top-level nodes el color es null y la card mantiene fondo
   *  blanco. Para hijos de una sección expandida, el color tiñe sutil
   *  el fondo para que el ojo agrupe visualmente. */
  sectionColor: string | null;
  /** Expresión `relevant` cruda — para mostrar en el detail panel y en
   *  el hover del edge ("si X = Y"). Solo en los nodos que tienen
   *  visibilidad condicional. */
  relevantExpression: string | null;
  /** Visibilidad que esta pregunta/sección hereda implícitamente de
   *  algún ancestro sección con `relevant`. Si ningún ancestro tiene
   *  relevant, queda null. Si hay varios (anidados), guardamos la
   *  cadena más cercana → más lejana — así la card puede mostrar
   *  "heredado de Sección A (que a su vez depende de Sección B)".
   *
   *  Casos en los que es útil: imagine una sección "Datos del jefe"
   *  con `relevant = ${tiene_jefe} = 'si'`. Las preguntas dentro NO
   *  tienen relevant propio, pero implícitamente NO se muestran si
   *  `tiene_jefe ≠ 'si'`. Esto refleja esa cadena. */
  /** En una repetición, cuántas veces se repite en corto ("3 veces", "según ..."). Vacío si lo decide el encuestador. */
  vueltas?: string;
  inheritedRelevant: Array<{
    /** Id del ancestro sección que aporta esta capa de visibilidad. */
    fromSectionId: string;
    /** Nombre técnico del ancestro — para que el caller sepa qué
     *  sección referenciar. */
    fromSectionName: string;
    /** Label visible del ancestro. */
    fromSectionLabel: string;
    /** Expresión `relevant` de ese ancestro. */
    expression: string;
  }>;
};

/**
 * Tipo de relación entre source y target. Aunque todos los edges del
 * canvas representan visibilidad (`relevant`), distinguimos qué nivel
 * granular tienen para que el usuario lea de un vistazo si la
 * dependencia es macro (sección → sección) o micro (variable → variable
 * dentro de la misma sección):
 *
 *   * "section-to-section"   — A y B son ambas secciones (macro).
 *   * "variable-to-section"  — una pregunta condiciona una sección
 *                              entera (afecta a todo lo que vive dentro).
 *   * "section-to-variable"  — una sección condiciona una pregunta
 *                              individual (raro pero sintácticamente
 *                              posible si el `relevant` referencia
 *                              `${seccion_name}`).
 *   * "variable-to-variable" — ambos extremos son preguntas (micro).
 */
export type EdgeRelationKind =
  | "section-to-section"
  | "variable-to-section"
  | "section-to-variable"
  | "variable-to-variable";

/**
 * Tipos de dependencia lógica que el canvas modela. Cada uno tiene
 * un significado distinto:
 *   - "depends-on" — visibilidad (relevant). El target aparece solo
 *     cuando la condición sobre el source es verdadera.
 *   - "constrained-by" — restricción (constraint). El valor del
 *     target debe satisfacer una expresión que referencia al source.
 *   - "calculated-from" — cálculo (calculation). El valor del target
 *     se computa a partir del source.
 *   - "choice-filter" — filtro de opciones (choice_filter). Las
 *     opciones del target dependen del valor del source.
 *
 * Cada kind se renderiza con estilo visual distinto (color base
 * por expresión + stroke pattern por kind).
 */
export type GraphEdgeKind =
  | "depends-on"
  | "constrained-by"
  | "calculated-from"
  | "choice-filter";

export type GraphEdge = {
  source: string;
  target: string;
  kind: GraphEdgeKind;
  /** Granularidad de los extremos (sección/variable) para diferenciar
   *  visualmente edges macro vs micro. */
  relation: EdgeRelationKind;
  /** Expresión cruda de la dependencia (relevant/constraint/etc).
   *  Usada para tooltip + bundling. */
  expression: string;
  /** La arista resume tantas condiciones hacia preguntas de este grupo (`agruparHaciaGrupo`). */
  agrupadas?: number;
};

export type LogicGraph = {
  /** Nodes top-level: secciones raíz + preguntas que NO están dentro de
   *  ninguna sección (caso raro pero posible — preguntas previas al
   *  primer begin_group, por ejemplo). */
  rootNodes: GraphNode[];
  /** Edges de aparición, validación, cálculo y filtros de lista. La
   *  resolución (a qué nodo "real" apunta el edge cuando hay sección
   *  colapsada en medio) se hace en el render. */
  edges: GraphEdge[];
  /** Indexa todos los nodos del árbol — incluso los anidados — para
   *  lookup O(1) en el render. */
  byId: Map<string, GraphNode>;
  /** Cálculos que no entran en ninguna condición de apertura: no se dibujan (serían tarjetas sueltas sin conexión;
   *  un conjoint trae 246) y se cuentan para decirlo en pantalla. Viven en la pestaña Cálculos. */
  calculosOmitidos: number;
  /** Datos automáticos (start, end, deviceid…) que no condicionan nada: no ocupan el mapa (recorrido 2026-12-08). */
  automaticosOmitidos: number;
  /** Campos ocultos que no condicionan nada: los llena el enlace, no quien responde. */
  ocultosOmitidos: number;
};

/**
 * Construye el grafo a partir del workbook ya estructurado.
 */
export function buildLogicGraph(
  structure: BuilderStructure,
  catalogs: CatalogSummary[],
): LogicGraph {
  // Indexamos catálogos para lookup rápido.
  const catalogMap = new Map<string, CatalogSummary>();
  for (const catalog of catalogs) {
    catalogMap.set(catalog.listName, catalog);
  }

  // -- 1. Crear todos los nodes (sin parent), con catalogContext donde aplique --
  const byId = new Map<string, GraphNode>();
  const nodeByVarName = new Map<string, GraphNode>();
  // El título que se lee en el Mapa: `${x}` como «[Etiqueta corta]» y `<br>` como espacio, nunca crudos (E11b).
  const etiquetas = new Map(structure.outline.map((n) => [n.name, n.label] as const));
  const lector = { etiquetaDe: (n: string) => etiquetas.get(n) };
  // Lo que citan las condiciones de apertura: un cálculo que nadie cita y que no tiene condición propia no es lógica
  // de apertura y no se dibuja (E12 editor-conjoint).
  const citadosEnCondiciones = new Set<string>();
  for (const node of structure.outline) {
    const ast = node.relevant.trim() ? parseExpression(node.relevant) : null;
    if (ast) for (const r of collectRefs(ast)) citadosEnCondiciones.add(r);
  }
  let calculosOmitidos = 0;
  let automaticosOmitidos = 0;
  let ocultosOmitidos = 0;
  // Un ranking escrito fila por fila es una sola tarjeta: su grilla y sus puestos no se dibujan, y lo que los cita
  // apunta a la tarjeta del ranking (ordenTabla/rankingExpandido).
  const rankingDeFila = new Map<number, number>();
  for (const node of structure.outline) for (const i of node.rankingExpandido?.filasTecnicas ?? []) rankingDeFila.set(i, node.rowIndex);
  for (const node of structure.outline) {
    if (!node.name) continue;
    const ranking = rankingDeFila.get(node.rowIndex);
    if (ranking != null) {
      const tarjeta = byId.get(`q:${ranking}`);
      if (tarjeta) nodeByVarName.set(node.name, tarjeta);
      continue;
    }
    if (node.kind === "calculate" && !node.relevant.trim() && !citadosEnCondiciones.has(node.name)) {
      calculosOmitidos += 1;
      continue;
    }
    if (node.kind === "question" && esMetadato(node.typeInfo.base) && !node.relevant.trim() && !citadosEnCondiciones.has(node.name)) {
      automaticosOmitidos += 1;
      continue;
    }
    if (node.kind === "question" && node.typeInfo.base === "hidden" && !node.relevant.trim() && !citadosEnCondiciones.has(node.name)) {
      ocultosOmitidos += 1;
      continue;
    }
    const isSection = node.kind === "section" || node.kind === "repeat";
    const id = `q:${node.rowIndex}`;
    const graphNode: GraphNode = {
      id,
      kind: isSection ? "section" : "question",
      name: node.name,
      title: ((!node.label || node.label === node.name) && node.rolOculto ? definicionRol(node.rolOculto).nombre : textoPreguntaPlano(node.label || node.name, lector)) || node.name,
      subtitle: node.name,
      baseType: node.rankingExpandido ? "rank" : node.typeInfo.base,
      rowIndex: node.rowIndex,
      children: [],
      sectionColor: null, // se asigna en paso 5
      relevantExpression: node.relevant ? node.relevant : null,
      inheritedRelevant: [], // se calcula en paso 6
      ...(node.kind === "repeat" ? { vueltas: resumenDeVueltas(node.repeat_count, structure) } : {}),
    };
    // Catalog context para selects.
    if (
      (node.typeInfo.base === "select_one" ||
        node.typeInfo.base === "select_multiple") &&
      node.typeInfo.listName
    ) {
      const catalog = catalogMap.get(node.typeInfo.listName);
      if (catalog) {
        graphNode.catalogContext = {
          listName: catalog.listName,
          itemCount: catalog.items.length,
          preview: catalog.items.slice(0, 5),
          items: catalog.items,
        };
      }
    }
    byId.set(id, graphNode);
    nodeByVarName.set(node.name, graphNode);
  }

  // -- 2. Construir el árbol: cada pregunta/sección apunta a su contenedor --
  // `structure.rowToSectionId` mapea rowIndex → id de su sección padre
  // ("section-<rowIndex_del_begin>" o "section-root" para top-level).
  const rootNodes: GraphNode[] = [];
  for (const outlineNode of structure.outline) {
    const node = byId.get(`q:${outlineNode.rowIndex}`);
    if (!node) continue;
    const sectionId = structure.rowToSectionId.get(outlineNode.rowIndex);
    if (!sectionId || sectionId === "section-root") {
      rootNodes.push(node);
      continue;
    }
    // El sectionId es del estilo `section-<beginRow>`; la sección está
    // en byId con id `q:<beginRow>`.
    const parentBeginRow = sectionId.replace(/^section-/, "");
    const parentNode = byId.get(`q:${parentBeginRow}`);
    if (parentNode && parentNode.kind === "section") {
      parentNode.children.push(node);
    } else {
      // Si por alguna razón no encontramos el padre (datos corruptos),
      // colocamos el nodo como root para no perderlo.
      rootNodes.push(node);
    }
  }

  // -- 3. Edges: solo saltos lógicos de visibilidad (`relevant`) --
  // El mapa es de lógica de apertura; las demás dependencias del
  // XLSForm (constraint/calculation/choice_filter) se leen en la carta
  // de cada pregunta, no aquí.
  const edges: GraphEdge[] = [];
  const edgeSources: Array<{
    expression: string;
    kind: GraphEdgeKind;
  }>[] = [];
  for (const outlineNode of structure.outline) {
    const targetId = `q:${outlineNode.rowIndex}`;
    const targetNode = byId.get(targetId);
    if (!targetNode) continue;
    // El Mapa de lógica grafica SOLO saltos lógicos / condiciones de
    // apertura (visibilidad `relevant`). Validación (`constraint`),
    // cálculo (`calculation`) y filtro de opciones (`choice_filter`) NO
    // se dibujan aquí: ya viven en la carta de cada pregunta. Además, el
    // color y el carril del grafo se llavean por `relevantExpression`;
    // mezclar los otros tipos rompía ese sistema y volvía el mapa
    // ilegible (todo de un solo color). El mapa es de lógica de apertura.
    const candidates: Array<{ expression: string; kind: GraphEdgeKind }> = [
      { expression: outlineNode.relevant, kind: "depends-on" as GraphEdgeKind },
    ];
    const sources: Array<{ expression: string; kind: GraphEdgeKind }> =
      candidates.filter((s) => s.expression && s.expression.trim());
    edgeSources.push(sources);
    for (const { expression, kind } of sources) {
      const ast = parseExpression(expression);
      if (!ast) continue;
      const refs = collectRefs(ast);
      for (const refName of refs) {
        const sourceNode = nodeByVarName.get(refName);
        if (!sourceNode) continue;
        if (sourceNode.id === targetId) continue; // sin auto-loops
        const srcIsSection = sourceNode.kind === "section";
        const tgtIsSection = targetNode.kind === "section";
        const relation: EdgeRelationKind = srcIsSection && tgtIsSection
          ? "section-to-section"
          : !srcIsSection && tgtIsSection
            ? "variable-to-section"
            : srcIsSection && !tgtIsSection
              ? "section-to-variable"
              : "variable-to-variable";
        edges.push({
          source: sourceNode.id,
          target: targetId,
          kind,
          relation,
          expression,
        });
      }
    }
  }
  void edgeSources; // reservado para futuras agregaciones
  const agrupadas = agruparHaciaGrupo(edges, rootNodes);
  edges.length = 0;
  edges.push(...agrupadas);

  // -- 4. Subtítulo enriquecido para secciones colapsadas --
  // "<name técnico> · N preguntas dentro" (el campo `name` queda intacto).
  for (const node of byId.values()) {
    if (node.kind === "section") {
      const count = countQuestionsDeep(node);
      const noun = count === 1 ? "pregunta" : "preguntas";
      node.subtitle = `${node.name} (${count} ${noun})`;
    }
  }

  // -- 5. Color por sección (hash determinístico igual a PreguntasPanel) --
  // Cada sección recibe un color pastel HSL único; sus hijos lo heredan.
  // Las top-level questions (sin sección padre) tienen color = null y
  // la card se queda con fondo blanco.
  for (const root of rootNodes) {
    if (root.kind === "section") {
      const color = pastelHueFromName(root.name);
      root.sectionColor = color;
      paintChildren(root, color);
    }
  }

  // -- 6. Visibilidad heredada de secciones ancestro --
  // Recorre el árbol top-down. Para cada nodo, si su sección padre tiene
  // `relevant`, esa condición se le agrega a `inheritedRelevant`. Como
  // bajamos recursivamente, cada nodo acumula la cadena de ancestros
  // condicionales (más cercano primero, más lejano al final).
  //
  // Ejemplo: sec_padre.relevant = ${X}=1, sec_hija.relevant = ${Y}=2,
  //          pregunta dentro de sec_hija → inheritedRelevant = [sec_hija, sec_padre].
  const inheritFrom = (
    parents: GraphNode["inheritedRelevant"],
    current: GraphNode,
  ): void => {
    current.inheritedRelevant = parents;
    if (current.kind === "section") {
      const next: GraphNode["inheritedRelevant"] = current.relevantExpression
        ? [
            {
              fromSectionId: current.id,
              fromSectionName: current.name,
              fromSectionLabel: current.title,
              expression: current.relevantExpression,
            },
            ...parents,
          ]
        : parents;
      for (const child of current.children) inheritFrom(next, child);
    }
  };
  for (const root of rootNodes) inheritFrom([], root);

  return { rootNodes, edges, byId, calculosOmitidos, automaticosOmitidos, ocultosOmitidos };
}

/** Desde cuántas preguntas de un mismo grupo una pregunta las condiciona con una sola arista hacia el grupo. */
export const MIN_ARISTAS_AGRUPADAS = 4;

/**
 * Una pregunta que condiciona muchas filas de un mismo grupo (una grilla de orden: `selected(${p2}, '1')` en la fila
 * 1, `selected(${p2}, '2')` en la 2…) generaba una arista por fila, cada una con su riel y su color porque las
 * expresiones difieren: decenas de líneas paralelas cruzando las tarjetas. Esas aristas se juntan en UNA hacia el
 * grupo, que lleva la cuenta en `agrupadas`. Cada fila sigue mostrando su condición en su tarjeta. No se agrupa hacia
 * un grupo que contiene a la pregunta de origen (sería una arista hacia su propio contenedor).
 */
export function agruparHaciaGrupo(edges: readonly GraphEdge[], rootNodes: readonly GraphNode[]): GraphEdge[] {
  const padre = new Map<string, string>();
  const indexar = (n: GraphNode) => n.children.forEach((c) => { padre.set(c.id, n.id); indexar(c); });
  rootNodes.forEach(indexar);
  const contiene = (grupo: string, id: string) => {
    for (let p = padre.get(id); p; p = padre.get(p)) if (p === grupo) return true;
    return false;
  };
  const porClave = new Map<string, GraphEdge[]>();
  for (const e of edges) {
    const grupo = padre.get(e.target);
    if (!grupo || grupo === e.source || contiene(grupo, e.source)) continue;
    const clave = `${e.source}->${grupo}`;
    porClave.set(clave, [...(porClave.get(clave) ?? []), e]);
  }
  const out: GraphEdge[] = [];
  const hechas = new Set<string>();
  for (const e of edges) {
    const grupo = padre.get(e.target);
    const clave = grupo ? `${e.source}->${grupo}` : "";
    const juntas = porClave.get(clave);
    if (!grupo || !juntas || juntas.length < MIN_ARISTAS_AGRUPADAS) {
      out.push(e);
      continue;
    }
    if (hechas.has(clave)) continue;
    hechas.add(clave);
    out.push({ ...e, target: grupo, relation: e.relation === "section-to-variable" || e.relation === "section-to-section" ? "section-to-section" : "variable-to-section", agrupadas: juntas.length });
  }
  return out;
}

/** Pinta recursivamente el `sectionColor` de los hijos de una sección. */
function paintChildren(parent: GraphNode, color: string) {
  for (const child of parent.children) {
    child.sectionColor = color;
    if (child.kind === "section") {
      // Sub-sección: si quiere, podríamos darle un tono distinto, pero
      // por simplicidad heredamos el del ancestro top-level.
      paintChildren(child, color);
    }
  }
}

/**
 * Hash determinístico nombre → color pastel HSL. Misma fórmula que usa
 * `PreguntasPanel.tsx` para que el ojo asocie las secciones del canvas
 * con las del módulo de Carga (consistencia cross-feature).
 */
function pastelHueFromName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue}, 42%, 95%)`;
}

/** Cuenta recursivamente las preguntas (no secciones) dentro de un nodo. */
function countQuestionsDeep(node: GraphNode): number {
  let count = 0;
  for (const child of node.children) {
    if (child.kind === "question") count += 1;
    else count += countQuestionsDeep(child);
  }
  return count;
}
