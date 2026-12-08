// =============================================================================
// parsing/buildIndex.ts — derivar la estructura jerárquica del survey + índice
// =============================================================================
// El editor mantiene en memoria el `XlsformEditorWorkbook` (3 hojas como arrays
// de strings). Para renderizar el outline jerárquico, validar referencias y
// detectar dependencias necesitamos un *cache derivado* — el `XlsformIndex` —
// que se recalcula completo en cada cambio del workbook (es barato; los
// formularios típicos rondan 100-400 filas).
//
// Funciones expuestas:
//   - `parseBuilderStructure(survey)` → `BuilderStructure`
//   - `extractChoiceItems(choices, listName)` → opciones de una lista
//   - `buildCatalogs(choices)` → todas las listas
//   - `buildXlsformIndex(workbook)` → todo junto + dependencias detectadas
//   - `resolveInsertionIndex(structure, selection, survey)` → dónde insertar
//     una pregunta nueva según el cursor actual
//   - `getSiblingRows(structure, rowIndex)` → previo/siguiente del mismo padre
//   - `previewKindLabel(node)` → etiqueta humana del tipo de fila
// =============================================================================

import type {
  TypeInfo,
  BuilderNode,
  BuilderNodeKind,
  BuilderSelection,
  BuilderStructure,
  CatalogSummary,
  ChoiceItem,
  DependencyKind,
  SectionMeta,
  XlsformDependency,
  XlsformEditorSheet,
  XlsformEditorWorkbook,
  XlsformIndex,
} from "../types";
import {
  asRequired,
  extractExpressionVariables,
  parseType,
  typeLabel,
} from "./parseType";
import { rowToRecord } from "./sheetUtils";
import { leerConfigOrden, nombresCitables } from "../ordenTabla/modeloOrdenTabla";
import { leerRankingsExpandidos } from "../ordenTabla/rankingExpandido";
import { rolDeFila } from "../ocultos/modeloOcultos";

// -----------------------------------------------------------------------------
// Choices: lista de opciones por listName
// -----------------------------------------------------------------------------

/** Índices de las columnas de etiqueta en orden de preferencia: label, label::es, el resto de idiomas. */
function columnasDeEtiqueta(columns: string[]): number[] {
  const idx = (pred: (c: string) => boolean) => columns.map((c, i) => (pred(c.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
  return [
    ...idx((c) => c === "label"),
    ...idx((c) => c.startsWith("label::") && /::(es|spanish|español)/.test(c)),
    ...idx((c) => c.startsWith("label::") && !/::(es|spanish|español)/.test(c)),
  ];
}

export function extractChoiceItems(
  choicesSheet: XlsformEditorSheet,
  listName: string,
): ChoiceItem[] {
  const listCol = choicesSheet.columns.indexOf("list_name");
  const nameCol = choicesSheet.columns.indexOf("name");
  const labelCols = columnasDeEtiqueta(choicesSheet.columns);
  if (listCol < 0) return [];
  return choicesSheet.rows
    .map((row, rowIndex) => ({
      rowIndex,
      listName: row[listCol] ?? "",
      name: nameCol >= 0 ? (row[nameCol] ?? "") : "",
      // `label` primero; si está vacía, el primer idioma con texto (español antes que el resto),
      // igual que las preguntas. Sin esto, un formulario solo con label::English leía códigos.
      label: labelCols.map((c) => row[c] ?? "").find((v) => v.trim() !== "") ?? "",
    }))
    .filter((row) => row.listName === listName)
    .map(({ rowIndex, name, label }) => ({ rowIndex, name, label }));
}

export function buildCatalogs(choicesSheet: XlsformEditorSheet): CatalogSummary[] {
  const listCol = choicesSheet.columns.indexOf("list_name");
  const nameCol = choicesSheet.columns.indexOf("name");
  const labelCol = choicesSheet.columns.indexOf("label");
  if (listCol < 0) return [];

  const groups = new Map<string, ChoiceItem[]>();
  choicesSheet.rows.forEach((row, rowIndex) => {
    const listName = (row[listCol] ?? "").trim();
    if (!listName) return;
    const item: ChoiceItem = {
      rowIndex,
      name: nameCol >= 0 ? (row[nameCol] ?? "") : "",
      label: labelCol >= 0 ? (row[labelCol] ?? "") : "",
    };
    const current = groups.get(listName) ?? [];
    current.push(item);
    groups.set(listName, current);
  });

  return Array.from(groups.entries())
    .map(([listName, items]) => ({
      listName,
      title: items[0]?.label || listName,
      items,
    }))
    .sort((a, b) => a.listName.localeCompare(b.listName));
}

// -----------------------------------------------------------------------------
// Dependencias detectadas en relevant/constraint/calculation/choice_filter
// -----------------------------------------------------------------------------

function collectDependencies(node: BuilderNode): XlsformDependency[] {
  const sources: Array<{ kind: DependencyKind; expression: string }> = [
    { kind: "relevant", expression: node.relevant },
    { kind: "constraint", expression: node.constraint },
    { kind: "calculation", expression: node.calculation },
    { kind: "choice_filter", expression: node.choiceFilter },
  ];

  return sources
    .filter((item) => !!item.expression)
    .flatMap((source) =>
      extractExpressionVariables(source.expression).map((toName) => ({
        fromRowIndex: node.rowIndex,
        fromName: node.name,
        toName,
        kind: source.kind,
        expression: source.expression,
      })),
    );
}

// -----------------------------------------------------------------------------
// Estructura jerárquica del survey
// -----------------------------------------------------------------------------

/**
 * Kobo y algunos instrumentos propios dejan `type` = «select_one» y ponen la lista en otra columna de survey
 * (`select_from_list_name` o `list_name`). Sin esto la pregunta se leía sin opciones (154 preguntas en el
 * corpus de formularios tipo). `raw` no cambia: la hoja se escribe tal como vino.
 */
function conListaEnColumna(info: TypeInfo, record: Record<string, string>): TypeInfo {
  if (info.listName || !/^(select_one|select_multiple|rank)$/.test(info.base)) return info;
  const lista = (record.select_from_list_name ?? "").trim() || (record.list_name ?? "").trim();
  return lista ? { ...info, listName: lista } : info;
}

export function parseBuilderStructure(survey: XlsformEditorSheet): BuilderStructure {
  const outline: BuilderNode[] = [];
  const byRow = new Map<number, BuilderNode>();
  const rowToSectionId = new Map<number, string>();
  const sections = new Map<string, SectionMeta>();
  const spans = new Map<number, { start: number; end: number }>();
  const unmatchedEndRows: number[] = [];
  const unclosedSectionIds: string[] = [];

  sections.set("root", {
    id: "root",
    rowIndex: null,
    endRowIndex: null,
    depth: 0,
    kind: "root",
    label: "Formulario principal",
    name: "root",
    parentId: null,
    itemCount: 0,
  });

  const stack: string[] = ["root"];

  survey.rows.forEach((_, rowIndex) => {
    const record = rowToRecord(survey, rowIndex);
    const typeInfo = conListaEnColumna(parseType(record.type ?? ""), record);
    const label =
      (record.label ?? "").trim() ||
      (record.name ?? "").trim() ||
      `Elemento ${rowIndex + 1}`;
    const sectionId = stack[stack.length - 1] ?? "root";

    if (typeInfo.base === "end_group" || typeInfo.base === "end_repeat") {
      if (stack.length <= 1) {
        unmatchedEndRows.push(rowIndex);
        return;
      }
      const closing = stack.pop();
      if (closing && sections.has(closing)) {
        const meta = sections.get(closing)!;
        meta.endRowIndex = rowIndex;
        sections.set(closing, meta);
        if (meta.rowIndex != null) {
          spans.set(meta.rowIndex, { start: meta.rowIndex, end: rowIndex });
        }
      }
      return;
    }

    if (typeInfo.base === "begin_group" || typeInfo.base === "begin_repeat") {
      const id = `section-${rowIndex}`;
      const kind: BuilderNodeKind = typeInfo.base === "begin_repeat" ? "repeat" : "section";
      const depth = Math.max(stack.length - 1, 0);
      const node: BuilderNode = {
        rowIndex,
        depth,
        kind,
        label,
        name: (record.name ?? "").trim(),
        sectionId,
        typeInfo,
        required: false,
        relevant: (record.relevant ?? "").trim(),
        constraint: (record.constraint ?? "").trim(),
        constraint_message: (record.constraint_message ?? "").trim(),
        calculation: (record.calculation ?? "").trim(),
        choiceFilter: (record.choice_filter ?? "").trim(),
        hint: (record.hint ?? "").trim(),
        appearance: (record.appearance ?? "").trim(),
        mediaImage: (record["media::image"] ?? "").trim(),
        mediaAudio: (record["media::audio"] ?? "").trim(),
        mediaVideo: (record["media::video"] ?? "").trim(),
        paperNumber: (record.paper_number ?? "").trim(),
        paperLabel: (record.paper_label ?? "").trim(),
        paperLayout: (record.paper_layout ?? "").trim(),
        paperGroup: (record.paper_group ?? "").trim(),
        paperSubgroup: (record.paper_subgroup ?? "").trim(),
        paperSubletter: (record.paper_subletter ?? "").trim(),
        paperOnly: (record.paper_only ?? "").trim(),
        paperSkip: (record.paper_skip ?? "").trim(),
        repeat_count: (record.repeat_count ?? "").trim(),
        read_only: (record.read_only ?? "").trim(),
        default: (record.default ?? "").trim(),
        guidanceHint: (record.guidance_hint ?? "").trim(),
        trigger: (record.trigger ?? "").trim(),
        required_message: (record.required_message ?? "").trim(),
        parameters: (record.parameters ?? "").trim(),
      };
      outline.push(node);
      byRow.set(rowIndex, node);
      rowToSectionId.set(rowIndex, sectionId);
      spans.set(rowIndex, { start: rowIndex, end: rowIndex });
      sections.set(id, {
        id,
        rowIndex,
        endRowIndex: null,
        depth,
        kind: kind === "repeat" ? "repeat" : "section",
        label,
        name: (record.name ?? "").trim(),
        parentId: sectionId,
        itemCount: 0,
      });
      stack.push(id);
      const parent = sections.get(sectionId);
      if (parent) parent.itemCount += 1;
      return;
    }

    if (!typeInfo.base) return;

    const kind: BuilderNodeKind =
      typeInfo.base === "note"
        ? "note"
        : typeInfo.base === "calculate"
          ? "calculate"
          : "question";

    const node: BuilderNode = {
      rowIndex,
      depth: Math.max(stack.length - 1, 0),
      kind,
      label,
      name: (record.name ?? "").trim(),
      sectionId,
      typeInfo,
      required: asRequired(record.required ?? ""),
      requiredRaw: (record.required ?? "").trim(),
      relevant: (record.relevant ?? "").trim(),
      constraint: (record.constraint ?? "").trim(),
      constraint_message: (record.constraint_message ?? "").trim(),
      calculation: (record.calculation ?? "").trim(),
      choiceFilter: (record.choice_filter ?? "").trim(),
      hint: (record.hint ?? "").trim(),
      appearance: (record.appearance ?? "").trim(),
      mediaImage: (record["media::image"] ?? "").trim(),
      mediaAudio: (record["media::audio"] ?? "").trim(),
      mediaVideo: (record["media::video"] ?? "").trim(),
      paperNumber: (record.paper_number ?? "").trim(),
      paperLabel: (record.paper_label ?? "").trim(),
      paperLayout: (record.paper_layout ?? "").trim(),
      paperGroup: (record.paper_group ?? "").trim(),
      paperSubgroup: (record.paper_subgroup ?? "").trim(),
      paperSubletter: (record.paper_subletter ?? "").trim(),
      paperOnly: (record.paper_only ?? "").trim(),
      paperSkip: (record.paper_skip ?? "").trim(),
      repeat_count: (record.repeat_count ?? "").trim(),
      read_only: (record.read_only ?? "").trim(),
      default: (record.default ?? "").trim(),
      guidanceHint: (record.guidance_hint ?? "").trim(),
      trigger: (record.trigger ?? "").trim(),
      required_message: (record.required_message ?? "").trim(),
      parameters: (record.parameters ?? "").trim(),
    };
    const ordenTabla = leerConfigOrden(record);
    if (ordenTabla) node.ordenTabla = ordenTabla;
    const rolOculto = rolDeFila(record);
    if (rolOculto && node.typeInfo.base === "hidden") node.rolOculto = rolOculto;
    outline.push(node);
    byRow.set(rowIndex, node);
    rowToSectionId.set(rowIndex, sectionId);
    spans.set(rowIndex, { start: rowIndex, end: rowIndex });
    const section = sections.get(sectionId);
    if (section) section.itemCount += 1;
  });

  // Secciones sin cerrar: el span se extiende hasta el final del survey.
  for (const id of stack.slice(1)) {
    const meta = sections.get(id);
    if (!meta || meta.rowIndex == null) continue;
    unclosedSectionIds.push(id);
    spans.set(meta.rowIndex, {
      start: meta.rowIndex,
      end: Math.max(survey.rows.length - 1, meta.rowIndex),
    });
  }

  return {
    outline,
    byRow,
    sections,
    rowToSectionId,
    firstSelectableRow: outline[0]?.rowIndex ?? null,
    spans,
    unmatchedEndRows,
    unclosedSectionIds,
  };
}

// -----------------------------------------------------------------------------
// Índice global del workbook (todo en uno)
// -----------------------------------------------------------------------------

export function buildXlsformIndex(workbook: XlsformEditorWorkbook): XlsformIndex {
  const structure = parseBuilderStructure(workbook.survey);
  // Un ranking escrito fila por fila se lee como una sola pregunta (ordenTabla/rankingExpandido.ts).
  for (const r of leerRankingsExpandidos(workbook)) {
    const nodo = structure.byRow.get(r.fila);
    if (nodo) nodo.rankingExpandido = r;
  }
  const catalogs = buildCatalogs(workbook.choices);
  const variablesByName = new Map<string, BuilderNode[]>();
  const catalogsByName = new Map<string, CatalogSummary>();
  const questionsByCatalog = new Map<string, BuilderNode[]>();
  const dependencies: XlsformDependency[] = [];
  const dependentsByName = new Map<string, XlsformDependency[]>();
  const dependenciesByName = new Map<string, XlsformDependency[]>();

  catalogs.forEach((catalog) => catalogsByName.set(catalog.listName, catalog));

  structure.outline.forEach((node) => {
    if (node.name) {
      const current = variablesByName.get(node.name) ?? [];
      current.push(node);
      variablesByName.set(node.name, current);
    }
    if (node.typeInfo.listName) {
      if (!catalogsByName.has(node.typeInfo.listName)) {
        const emptyCatalog: CatalogSummary = {
          listName: node.typeInfo.listName,
          title: node.typeInfo.listName,
          items: [],
        };
        catalogsByName.set(node.typeInfo.listName, emptyCatalog);
        catalogs.push(emptyCatalog);
      }
      const current = questionsByCatalog.get(node.typeInfo.listName) ?? [];
      current.push(node);
      questionsByCatalog.set(node.typeInfo.listName, current);
    }

    const nodeDependencies = collectDependencies(node);
    dependencies.push(...nodeDependencies);
    if (node.name && nodeDependencies.length) {
      dependenciesByName.set(node.name, [
        ...(dependenciesByName.get(node.name) ?? []),
        ...nodeDependencies,
      ]);
    }
    nodeDependencies.forEach((dependency) => {
      dependentsByName.set(dependency.toName, [
        ...(dependentsByName.get(dependency.toName) ?? []),
        dependency,
      ]);
    });
  });

  // `${pX_otro}` y `${pX_1ra}` de una tabla de lugares existen en la base aunque no tengan fila en el editor.
  const citables = nombresCitables(structure, catalogsByName);
  const missingReferences = dependencies.filter(
    (dependency) => !variablesByName.has(dependency.toName) && !citables.has(dependency.toName),
  );
  catalogs.sort((a, b) => a.listName.localeCompare(b.listName));

  return {
    structure,
    catalogs,
    variablesByName,
    catalogsByName,
    questionsByCatalog,
    dependencies,
    dependentsByName,
    dependenciesByName,
    missingReferences,
    stats: {
      nQuestions: structure.outline.filter(
        (node) => node.kind === "question" || node.kind === "note" || node.kind === "calculate",
      ).length,
      nSections: Array.from(structure.sections.values()).filter(
        (section) => section.kind !== "root",
      ).length,
      nCatalogs: catalogs.length,
      nDependencies: dependencies.length,
      nMissingReferences: missingReferences.length,
    },
  };
}

// -----------------------------------------------------------------------------
// Helpers de inserción y navegación
// -----------------------------------------------------------------------------

/**
 * Calcula el índice donde insertar una pregunta nueva según la selección
 * actual. Si la selección es una sección abierta, inserta justo antes del
 * `end_*` correspondiente.
 */
export function resolveInsertionIndex(
  structure: BuilderStructure | null,
  selection: BuilderSelection | null,
  survey: XlsformEditorSheet,
): number {
  if (!structure || !selection || selection.kind === "settings") return survey.rows.length;
  const node = structure.byRow.get(selection.rowIndex);
  if (!node) return survey.rows.length;
  if (node.kind === "section" || node.kind === "repeat") {
    const section = Array.from(structure.sections.values()).find(
      (entry) => entry.rowIndex === selection.rowIndex,
    );
    if (section && section.endRowIndex != null) return section.endRowIndex;
  }
  const sectionId = structure.rowToSectionId.get(selection.rowIndex);
  const section = sectionId ? structure.sections.get(sectionId) : null;
  if (section && section.kind !== "root" && section.endRowIndex != null) return section.endRowIndex;
  return selection.rowIndex + 1;
}

/**
 * Dónde va una sección nueva pedida desde "Añadir pieza": después de la sección elegida o de la que contiene a la pieza
 * elegida, al mismo nivel. Con `resolveInsertionIndex` quedaba dentro: al armar el formulario, la segunda sección se
 * anidaba en la primera (capacitación del 2026-12-04). Para anidar está el "+" entre filas de la Estructura.
 */
export function indiceParaSeccionNueva(
  structure: BuilderStructure | null,
  selection: BuilderSelection | null,
  survey: XlsformEditorSheet,
): number {
  if (!structure || !selection || selection.kind === "settings") return survey.rows.length;
  const node = structure.byRow.get(selection.rowIndex);
  if (!node) return survey.rows.length;
  const propia = node.kind === "section" || node.kind === "repeat"
    ? Array.from(structure.sections.values()).find((entry) => entry.rowIndex === selection.rowIndex)
    : null;
  const id = structure.rowToSectionId.get(selection.rowIndex);
  const seccion = propia ?? (id ? structure.sections.get(id) : null);
  if (seccion && seccion.kind !== "root" && seccion.endRowIndex != null) return seccion.endRowIndex + 1;
  return selection.rowIndex + 1;
}

export function previewKindLabel(node: BuilderNode | null): string {
  if (!node) return "Elemento";
  if (node.kind === "section") return "Sección";
  if (node.kind === "repeat") return "Bloque repetido";
  if (node.kind === "note") return "Nota informativa";
  if (node.kind === "calculate") return "Cálculo";
  return typeLabel(node.typeInfo.base);
}

export function getSiblingRows(
  structure: BuilderStructure | null,
  rowIndex: number | null,
): { prevRow: number | null; nextRow: number | null } {
  if (!structure || rowIndex == null) return { prevRow: null, nextRow: null };
  const node = structure.byRow.get(rowIndex);
  if (!node) return { prevRow: null, nextRow: null };
  const siblings = structure.outline.filter((entry) => entry.sectionId === node.sectionId);
  const index = siblings.findIndex((entry) => entry.rowIndex === rowIndex);
  return {
    prevRow: siblings[index - 1]?.rowIndex ?? null,
    nextRow: siblings[index + 1]?.rowIndex ?? null,
  };
}
