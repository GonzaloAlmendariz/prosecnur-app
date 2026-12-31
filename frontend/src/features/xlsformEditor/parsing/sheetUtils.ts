// =============================================================================
// parsing/sheetUtils.ts — utilidades sobre XlsformEditorSheet
// =============================================================================
// Funciones puras de manipulación de hojas (clone, getSheet, ensureColumn,
// rowToRecord, setCell, insertRecord, deleteRow) y constructores básicos
// (makeSheet, createBlankWorkbook).
//
// Todo lo que vivía inline en `XlsformEditorPage.tsx` y no dependía del
// estado de React.
// =============================================================================

import type {
  SheetKey,
  XlsformEditorSheet,
  XlsformEditorWorkbook,
} from "../types";
import {
  CHOICES_COLUMNS,
  PAPER_COLUMNS,
  SETTINGS_COLUMNS,
  SURVEY_COLUMNS,
} from "../types";

// -----------------------------------------------------------------------------
// Constructores
// -----------------------------------------------------------------------------

export function makeSheet(name: string, columns: readonly string[]): XlsformEditorSheet {
  return { name, columns: [...columns], rows: [] };
}

export function createBlankWorkbook(): XlsformEditorWorkbook {
  return {
    survey: makeSheet("survey", SURVEY_COLUMNS),
    choices: makeSheet("choices", CHOICES_COLUMNS),
    settings: {
      name: "settings",
      columns: [...SETTINGS_COLUMNS],
      rows: [["Nuevo formulario", "nuevo_formulario", "1", "es"]],
    },
    paper: makeSheet("paper", PAPER_COLUMNS),
  };
}

// -----------------------------------------------------------------------------
// Clonado defensivo
// -----------------------------------------------------------------------------

export function cloneSheet(sheet: XlsformEditorSheet): XlsformEditorSheet {
  return {
    name: sheet.name ?? null,
    columns: [...sheet.columns],
    rows: sheet.rows.map((row) => [...row]),
  };
}

export function cloneWorkbook(book: XlsformEditorWorkbook): XlsformEditorWorkbook {
  const logic = book.surveyMonkeyLogic;
  const choiceOrderOverrides = logic?.choice_order_overrides ?? {};
  return {
    survey: cloneSheet(book.survey),
    choices: cloneSheet(book.choices),
    settings: cloneSheet(book.settings),
    paper: book.paper ? cloneSheet(book.paper) : makeSheet("paper", PAPER_COLUMNS),
    diagnostico: book.diagnostico ? cloneSheet(book.diagnostico) : null,
    // Se conservan tal cual (2026-12-02): sin esto, cada edición perdía las opciones externas y las entidades.
    ...(book.external_choices ? { external_choices: cloneSheet(book.external_choices) } : {}),
    ...(book.entities ? { entities: cloneSheet(book.entities) } : {}),
    ...(book.otras_hojas?.length ? { otras_hojas: book.otras_hojas.map(cloneSheet) } : {}),
    surveyMonkeyLogic: logic
      ? {
          rules: (logic.rules ?? logic.advanced_rules ?? []).map((rule) => ({ ...rule })),
          advanced_rules: (logic.advanced_rules ?? logic.rules ?? []).map((rule) => ({ ...rule })),
          visual_rules: (logic.visual_rules ?? []).map((rule) => ({
            ...rule,
            choices: (rule.choices ?? []).map((choice) => ({ ...choice, action: { ...choice.action } })),
          })),
	          choice_order_overrides: Object.fromEntries(
	            Object.entries(choiceOrderOverrides).map(([key, labels]) => [key, [...labels]]),
	          ),
	          choice_code_maps: (logic.choice_code_maps ?? []).map((map) => ({
	            ...map,
	            mappings: (map.mappings ?? []).map((item) => ({ ...item })),
	          })),
	        }
	      : null,
	  };
}

// -----------------------------------------------------------------------------
// Acceso por SheetKey
// -----------------------------------------------------------------------------

export function getSheet(workbook: XlsformEditorWorkbook, key: SheetKey): XlsformEditorSheet | null {
  if (key === "diagnostico") return workbook.diagnostico ?? null;
  if (key === "paper") return workbook.paper ?? null;
  return workbook[key];
}

// -----------------------------------------------------------------------------
// Mutadores in-place (usados por el reducer; cuídate de pasar copias)
// -----------------------------------------------------------------------------

/** Asegura que la hoja tenga la columna pedida. Devuelve el índice. */
export function ensureColumn(sheet: XlsformEditorSheet, columnName: string): number {
  const idx = sheet.columns.indexOf(columnName);
  if (idx >= 0) return idx;
  sheet.columns.push(columnName);
  sheet.rows = sheet.rows.map((row) => {
    const next = [...row];
    next.push("");
    return next;
  });
  return sheet.columns.length - 1;
}

/** Convierte una fila del array `rows` a un Record column→value. */
export function rowToRecord(sheet: XlsformEditorSheet, rowIndex: number): Record<string, string> {
  const row = sheet.rows[rowIndex] ?? [];
  const out: Record<string, string> = {};
  sheet.columns.forEach((column, idx) => {
    out[column] = row[idx] ?? "";
  });
  applyMultilingualFallback(out, "label");
  applyMultilingualFallback(out, "hint");
  applyMultilingualFallback(out, "constraint_message");
  applyMultilingualFallback(out, "required_message");
  return out;
}

/** Rango del idioma de una columna `base::idioma`: primero el español (`es`, `Español (es)`), luego el resto. */
function rangoDeIdioma(columna: string): number {
  const idioma = columna.split("::").slice(1).join("::").trim().toLowerCase();
  if (idioma === "es") return 0;
  if (/\(es\)$/.test(idioma) || idioma.startsWith("español") || idioma.startsWith("espanol")) return 1;
  return 2;
}

/** Orden en que se prefieren las columnas por idioma, el mismo al leer y al escribir. */
function ordenDeIdiomas(a: string, b: string): number {
  return rangoDeIdioma(a) - rangoDeIdioma(b) || a.localeCompare(b);
}

/**
 * Sin columna `base`, lee la del idioma preferido. Si `base` existe es el idioma principal (api/idiomasXlsform.ts) y
 * manda aunque esté vacía: mostrar ahí una traducción haría creer que el texto ya está escrito.
 */
function applyMultilingualFallback(record: Record<string, string>, base: string) {
  if (base in record) return;
  const candidates = Object.keys(record)
    .filter((key) => key.toLowerCase().startsWith(`${base.toLowerCase()}::`))
    .sort(ordenDeIdiomas);
  const first = candidates.map((key) => record[key]).find((value) => Boolean(value));
  if (first) record[base] = first;
}

/**
 * Lee la celda de una fila/columna. Devuelve "" si la celda no existe.
 */
export function getCell(
  sheet: XlsformEditorSheet,
  rowIndex: number,
  columnName: string,
): string {
  const colIndex = sheet.columns.indexOf(columnName);
  if (colIndex < 0) return "";
  const row = sheet.rows[rowIndex];
  if (!row) return "";
  return row[colIndex] ?? "";
}

/**
 * Reemplaza todas las apariciones de `${oldName}` por `${newName}` en
 * cualquier celda de las columnas listadas, sobre TODAS las filas.
 * Usado para refactor automático cuando se renombra una pregunta —
 * actualiza referencias en relevant/constraint/calculation/etc.
 *
 * Devuelve el número de celdas modificadas (no el número de
 * sustituciones — una celda puede tener múltiples ocurrencias de
 * `${oldName}` y se cuenta como 1).
 */
export function replaceVarReferences(
  sheet: XlsformEditorSheet,
  oldName: string,
  newName: string,
  columns: string[],
): number {
  if (oldName === newName || !oldName || !newName) return 0;
  // Escapar caracteres regex peligrosos en el old name. Los names
  // válidos de XLSForm matchean /^[a-zA-Z_][a-zA-Z0-9_]*$/ así que no
  // tienen metacharacters, pero por si acaso defensivo.
  const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\$\\{${escaped}\\}`, "g");
  const replacement = `\${${newName}}`;
  let cellsChanged = 0;
  for (const col of columnasDeLaHoja(sheet, columns)) {
    const colIdx = sheet.columns.indexOf(col);
    if (colIdx < 0) continue;
    for (let r = 0; r < sheet.rows.length; r += 1) {
      const row = sheet.rows[r]!;
      const cell = row[colIdx] ?? "";
      if (!cell.includes(`\${${oldName}}`)) continue;
      const newCell = cell.replace(pattern, replacement);
      if (newCell !== cell) {
        const nextRow = [...row];
        nextRow[colIdx] = newCell;
        sheet.rows[r] = nextRow;
        cellsChanged += 1;
      }
    }
  }
  return cellsChanged;
}

/**
 * Las columnas de la hoja que corresponden a las pedidas: la misma columna y sus variantes por idioma
 * (`label::Español (es)`, `hint::English (en)`, `constraint_message::...`). Sin esto, renombrar dejaba con el nombre
 * viejo las referencias de los formularios multilingües.
 */
export function columnasDeLaHoja(sheet: Pick<XlsformEditorSheet, "columns">, columns: readonly string[]): string[] {
  const bases = new Set(columns.map((c) => c.toLowerCase()));
  return sheet.columns.filter((c) => bases.has(c.toLowerCase()) || bases.has(c.split("::")[0]!.trim().toLowerCase()));
}

/**
 * Columnas del sheet `survey` que pueden contener referencias `${var}`.
 * Usado por `replaceVarReferences` cuando se renombra una pregunta.
 */
export const SURVEY_COLUMNS_WITH_VAR_REFS: readonly string[] = [
  "relevant",
  "constraint",
  "calculation",
  "choice_filter",
  "default",
  "label",
  "hint",
  "repeat_count",
  "constraint_message",
  "required_message",
  "trigger",
  "paper_label",
  "paper_skip",
  // La semilla del orden al azar (`randomize=true seed=${semilla}`) y las apariciones que citan a otra pregunta.
  "parameters",
  "appearance",
  "guidance_hint",
];

/** Columnas de la hoja `choices` que pueden citar una pregunta (`label` y sus idiomas). */
export const CHOICES_COLUMNS_WITH_VAR_REFS: readonly string[] = ["label"];

/**
 * Encuentra todas las filas que referencian `${name}` en cualquiera de
 * las columnas indicadas. Usado para advertir antes de borrar/renombrar
 * una pregunta que es referenciada por otras.
 *
 * Devuelve una lista de objetos con la fila, la columna y un snippet
 * de la celda donde aparece. Útil para mostrar al usuario "esta
 * pregunta está usada en N lugares" con detalle.
 *
 * Filtra `excludeRowIndex` para no incluir la propia fila (la pregunta
 * que se está borrando podría auto-referenciarse via `calculate` y eso
 * no es una "referencia a otra").
 */
export type VarReference = {
  rowIndex: number;
  column: string;
  snippet: string;
};
export function findVarReferences(
  sheet: XlsformEditorSheet,
  name: string,
  columns: readonly string[],
  excludeRowIndex?: number,
): VarReference[] {
  if (!name) return [];
  const needle = `\${${name}}`;
  const out: VarReference[] = [];
  for (const col of columnasDeLaHoja(sheet, columns)) {
    const colIdx = sheet.columns.indexOf(col);
    if (colIdx < 0) continue;
    for (let r = 0; r < sheet.rows.length; r += 1) {
      if (r === excludeRowIndex) continue;
      const row = sheet.rows[r]!;
      const cell = row[colIdx] ?? "";
      if (cell.includes(needle)) {
        // Snippet: hasta 60 chars centrados en el match.
        const idx = cell.indexOf(needle);
        const start = Math.max(0, idx - 20);
        const end = Math.min(cell.length, idx + needle.length + 20);
        const snippet =
          (start > 0 ? "…" : "") +
          cell.slice(start, end) +
          (end < cell.length ? "…" : "");
        out.push({ rowIndex: r, column: col, snippet });
      }
    }
  }
  return out;
}

/** Setea una celda creando columnas/filas faltantes con strings vacíos. */
/** Columnas de texto que un formulario multilingüe declara por idioma (`label::Español (es)`). */
const COLUMNAS_POR_IDIOMA = new Set(["label", "hint", "constraint_message", "required_message", "guidance_hint"]);

/**
 * La columna donde se escribe `columnName`. Si la hoja no tiene la columna sin idioma pero sí sus variantes por
 * idioma, se escribe en la del español (o la primera), la misma que se lee con `rowToRecord`: crear una columna
 * `label` aparte dejaba el texto viejo en la columna con idioma, que es la que usa la plataforma.
 */
export function columnaDeEscritura(sheet: Pick<XlsformEditorSheet, "columns">, columnName: string): string {
  if (!COLUMNAS_POR_IDIOMA.has(columnName) || sheet.columns.includes(columnName)) return columnName;
  const variantes = sheet.columns.filter((c) => c.toLowerCase().startsWith(`${columnName}::`));
  if (!variantes.length) return columnName;
  return [...variantes].sort(ordenDeIdiomas)[0]!;
}

export function setCell(
  sheet: XlsformEditorSheet,
  rowIndex: number,
  columnName: string,
  value: string,
): void {
  const colIndex = ensureColumn(sheet, columnaDeEscritura(sheet, columnName));
  while (sheet.rows.length <= rowIndex) {
    sheet.rows.push(new Array(sheet.columns.length).fill(""));
  }
  const row = [...(sheet.rows[rowIndex] ?? new Array(sheet.columns.length).fill(""))];
  while (row.length < sheet.columns.length) row.push("");
  row[colIndex] = value;
  sheet.rows[rowIndex] = row;
}

/** Inserta una fila en el índice dado, creando las columnas necesarias. */
export function insertRecord(
  sheet: XlsformEditorSheet,
  index: number,
  record: Record<string, string>,
): void {
  // Un texto sin idioma va a la columna con idioma de la hoja, salvo que el registro ya la traiga.
  const destino: Record<string, string> = {};
  Object.entries(record).forEach(([key, value]) => {
    const columna = columnaDeEscritura(sheet, key);
    if (columna !== key && columna in record) return;
    destino[columna] = value;
  });
  Object.keys(destino).forEach((key) => {
    ensureColumn(sheet, key);
  });
  const row = sheet.columns.map((column) => destino[column] ?? "");
  sheet.rows.splice(index, 0, row);
}

export function deleteRow(sheet: XlsformEditorSheet, rowIndex: number): void {
  sheet.rows.splice(rowIndex, 1);
}

/** Quita una columna y su valor en cada fila. Devuelve false si la hoja no la tiene. */
export function deleteColumn(sheet: XlsformEditorSheet, columnName: string): boolean {
  const idx = sheet.columns.indexOf(columnName);
  if (idx < 0) return false;
  sheet.columns.splice(idx, 1);
  sheet.rows = sheet.rows.map((row) => row.filter((_, i) => i !== idx));
  return true;
}

// -----------------------------------------------------------------------------
// Otros helpers de hoja
// -----------------------------------------------------------------------------

/** Genera un nombre de columna disponible con prefijo + sufijo numérico. */
export function makeColumnName(sheet: XlsformEditorSheet, prefix = "columna"): string {
  let i = sheet.columns.length + 1;
  let candidate = `${prefix}_${i}`;
  while (sheet.columns.includes(candidate)) {
    i += 1;
    candidate = `${prefix}_${i}`;
  }
  return candidate;
}
