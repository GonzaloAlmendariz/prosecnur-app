// Modelo del Editor XLSForm: hojas, ayudas de columna en español (el nombre XLSForm no se traduce),
// columnas de papel y columnas con expresiones. Extraído de sheets/SheetsView.tsx — refactor puro, revamp 2026-10-16.

import type { XlsformEditorSheet } from "../types";

export type TabKey = "survey" | "choices" | "settings" | "paper";

export const SHEET_PANEL_ID = "xlsform-sheet-panel";

export const TAB_HELP: Record<TabKey, { label: string; code: string; detail: string }> = {
  survey: {
    // "Cuestionario" y no "Preguntas": la cifra de la pestaña cuenta filas (secciones, cierres y automáticos incluidos)
    // y la cabecera del editor cuenta preguntas; con el mismo nombre decían 37 y 27 a la vez (recorrido del 10-12).
    label: "Cuestionario",
    code: "survey",
    detail: "Filas del cuestionario: preguntas, notas, cálculos, secciones y lógica.",
  },
  choices: {
    label: "Opciones",
    code: "choices",
    detail: "Catálogos reutilizables para preguntas de selección.",
  },
  settings: {
    label: "Configuración",
    code: "settings",
    detail: "Título, ID, versión e idioma principal del formulario.",
  },
  paper: {
    label: "Papel/PDF",
    code: "paper",
    detail: "Ajustes opcionales de salida impresa, sin cambiar el formulario digital.",
  },
};

export const PDF_EXTENSION_COLUMNS = new Set([
  "paper_number",
  "paper_label",
  "paper_layout",
  "paper_group",
  "paper_subgroup",
  "paper_subletter",
  "paper_only",
  "paper_skip",
]);

export const COLUMN_HELP: Record<string, { label: string; detail: string; badge?: string }> = {
  type: {
    label: "Tipo",
    detail: "Define qué bloque es: texto, número, selección, sección, cierre técnico, nota o cálculo.",
  },
  name: {
    label: "Código",
    detail: "Nombre interno de la variable. Se usa en lógica, cálculos, filtros y exportación.",
  },
  label: {
    label: "Texto visible",
    detail: "Pregunta o título que verá la persona encuestada.",
  },
  hint: {
    label: "Ayuda",
    detail: "Aclaración breve que acompaña la pregunta.",
  },
  required: {
    label: "Obligatoria",
    detail: "Marca si la respuesta es necesaria cuando la pregunta está visible.",
  },
  relevant: {
    label: "Condición",
    detail: "Regla que decide cuándo aparece la pieza.",
  },
  constraint: {
    label: "Restricción",
    detail: "Regla que controla si una respuesta es aceptable.",
  },
  constraint_message: {
    label: "Mensaje de restricción",
    detail: "Texto humano que aparece cuando la respuesta no cumple la regla.",
  },
  calculation: {
    label: "Cálculo",
    detail: "Fórmula que produce un valor automáticamente.",
  },
  choice_filter: {
    label: "Filtro de opciones",
    detail: "Reduce las opciones de un catálogo según una respuesta previa.",
  },
  appearance: {
    label: "Apariencia",
    detail: "Ajuste visual del formulario digital, como minimal, search o field-list.",
  },
  required_message: {
    label: "Mensaje de obligatoria",
    detail: "Texto que aparece cuando falta una respuesta obligatoria.",
  },
  default: {
    label: "Valor inicial",
    detail: "Respuesta que la pregunta trae marcada al abrirse.",
  },
  parameters: {
    label: "Parámetros",
    detail: "Ajustes propios del tipo de pregunta, como el paso de un rango o la calidad de una foto.",
  },
  repeat_count: {
    label: "Vueltas",
    detail: "Cuántas veces se repite la sección; puede ser un número o una respuesta previa.",
  },
  pulso_oculto: {
    label: "Campo oculto",
    detail: "La pregunta no se muestra al encuestado; su valor se llena desde la plataforma o un cálculo.",
  },
  pulso_revisado: { label: "Aviso revisado", detail: "Aviso de la revisión que ya se dio por revisado en esta fila." },
  pulso_orden: { label: "Orden: método", detail: "Cómo se ordenan las opciones en la tabla de orden." },
  pulso_orden_max: { label: "Orden: máximo de puestos", detail: "Cuántos puestos se pueden asignar como máximo." },
  pulso_orden_otro: { label: "Orden: otro", detail: "Opción que abre un texto para especificar otra respuesta." },
  pulso_orden_otro_texto: { label: "Orden: texto de otro", detail: "Rótulo del campo para especificar otra respuesta." },
  pulso_orden_sola: { label: "Orden: opción exclusiva", detail: "Opción que, si se elige, no admite otras." },
  pulso_orden_texto: { label: "Orden: enunciado", detail: "Texto que encabeza la tabla de orden." },
  pulso_orden_trato: { label: "Orden: trato", detail: "Forma de dirigirse al encuestado en el enunciado." },
  pulso_orden_msg_max: { label: "Orden: mensaje de máximo", detail: "Aviso cuando se asignan más puestos de los permitidos." },
  pulso_orden_msg_sola: { label: "Orden: mensaje de exclusiva", detail: "Aviso cuando la opción exclusiva se combina con otras." },
  pulso_orden_msg_repetido: { label: "Orden: mensaje de repetido", detail: "Aviso cuando dos opciones reciben el mismo puesto." },
  pulso_orden_pie: { label: "Orden: nota al pie", detail: "Texto bajo la tabla de orden." },
  pulso_orden_ayuda_papel: { label: "Orden: ayuda en papel", detail: "Instrucción que solo aparece en la versión impresa." },
  list_name: {
    label: "Catálogo",
    detail: "Lista reutilizable a la que pertenece una opción.",
  },
  paper_number: {
    label: "N° en papel",
    detail: "Numeración opcional para el PDF o cuestionario en papel. No afecta al formulario digital.",
    badge: "Papel",
  },
  paper_label: {
    label: "Texto en papel",
    detail: "Texto alternativo para el PDF si el papel necesita una redacción distinta.",
    badge: "Papel",
  },
  paper_layout: {
    label: "Diseño en papel",
    detail: "Indicación opcional de layout para la versión PDF o papel.",
    badge: "Papel",
  },
  paper_group: {
    label: "Grupo en papel",
    detail: "Agrupa piezas en la maqueta de papel sin cambiar la lógica del formulario.",
    badge: "Papel",
  },
  paper_subgroup: {
    label: "Subsección en papel",
    detail: "Banda de segundo nivel en el PDF. Un valor nuevo abre otra subsección.",
    badge: "Papel",
  },
  paper_subletter: {
    label: "Letra en papel",
    detail: 'En una matriz, numera la fila con a, b, c… en vez de un número. "@" marca el enunciado madre.',
    badge: "Papel",
  },
  paper_only: {
    label: "Solo papel",
    detail: "Marca piezas pensadas solo para la versión impresa.",
    badge: "Papel",
  },
  paper_skip: {
    label: "Ocultar en papel",
    detail: "Oculta esta pieza u opción en la versión PDF, sin ocultarla en el formulario digital.",
    badge: "Papel",
  },
};

export function isEmptyColumn(sheet: XlsformEditorSheet, columnName: string): boolean {
  const colIndex = sheet.columns.indexOf(columnName);
  if (colIndex < 0) return true;
  return sheet.rows.every((row) => !(row[colIndex] ?? "").trim());
}

export function isCollapsiblePdfColumn(sheetName: TabKey, columnName: string): boolean {
  return sheetName !== "paper" && PDF_EXTENSION_COLUMNS.has(columnName);
}

/** Columnas con expresiones — usamos `font-family: monospace` para
 *  facilitar lectura de `${var}`, operadores, etc. */
export const EXPRESSION_COLUMNS = new Set([
  "type",
  "relevant",
  "constraint",
  "calculation",
  "choice_filter",
  "default",
  "appearance",
  "name",
  "list_name",
  "trigger",
  "repeat_count",
]);

const HOJAS: readonly TabKey[] = ["survey", "choices", "settings", "paper"];

/** La hoja activa vive en el `foco` de la dirección (`?pestana=hojas&foco=choices`); sin foco, o con uno ajeno, es survey. */
export function hojaDesdeFoco(foco: string | null | undefined): TabKey {
  return HOJAS.find((h) => h === foco) ?? "survey";
}

/** Lo que se escribe en el `foco` al elegir una hoja: survey es el default y no se escribe. */
export function focoDeHoja(hoja: TabKey): string | null {
  return hoja === "survey" ? null : hoja;
}

const COLUMNAS_FIJAS: Record<TabKey, readonly string[]> = {
  survey: ["type", "name"],
  choices: ["list_name", "name"],
  settings: [],
  paper: ["id", "kind"],
};

/** Columnas que no se quitan: las identificadoras de cada hoja y el texto visible de preguntas y opciones. */
export function columnaProtegida(hoja: TabKey, columna: string): boolean {
  if (COLUMNAS_FIJAS[hoja].includes(columna)) return true;
  return (hoja === "survey" || hoja === "choices") && columna === "label";
}

/** Columnas identificadoras que quedan fijas a la izquierda (tras #), en su orden canónico. */
export function columnasFijas(hoja: TabKey, visibles: readonly string[]): string[] {
  const fijas = COLUMNAS_FIJAS[hoja];
  return fijas.filter((c) => visibles.includes(c));
}

/** Ordena las columnas visibles con las fijas primero (sticky exige que vayan pegadas a #). */
export function ordenarConFijas(hoja: TabKey, visibles: readonly string[]): string[] {
  const fijas = columnasFijas(hoja, visibles);
  return [...fijas, ...visibles.filter((c) => !fijas.includes(c))];
}
