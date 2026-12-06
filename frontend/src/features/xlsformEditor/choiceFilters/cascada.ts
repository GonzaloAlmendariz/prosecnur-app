// Filtro de opciones en cascada (F2, 2026-10-16): «el filtro de opciones tiene una ventana pero hasta que el editor no
// cree nada no se puede hacer nada con ella». La forma estándar de XLSForm: la lista de la pregunta hija lleva una
// columna con, por cada opción, el código de la respuesta de la pregunta madre que la habilita; la hija declara
// `choice_filter` = `<columna>=${madre}`. Funciones puras: leen y escriben un workbook nuevo.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseType } from "../parsing/parseType";

export type Cascada = {
  /** `name` de la pregunta madre. */
  madre: string;
  /** Columna de `choices` que vincula cada opción hija con una respuesta de la madre. */
  columna: string;
  /** Código de la opción hija → código de la respuesta madre que la habilita ("" = siempre visible). */
  asignaciones: Record<string, string>;
  /**
   * La madre admite varias respuestas (select_multiple): la expresión va con `selected(${madre}, columna)`, porque
   * `columna=${madre}` solo se cumple cuando se marcó una sola respuesta.
   */
  madreMultiple?: boolean;
};

const CASCADA_RE = /^\s*([A-Za-z_][\w.-]*)\s*=\s*\$\{([^}]+)\}\s*$/;

/** Lee un `choice_filter` simple (`columna=${madre}`); `null` si tiene otra forma. */
export function leerExpresionCascada(expr: string): { columna: string; madre: string } | null {
  const m = CASCADA_RE.exec(expr ?? "");
  return m ? { columna: m[1], madre: m[2].trim() } : null;
}

/** Columna sugerida para una madre: `filtro_<madre>`, libre en `choices`. */
export function columnaSugerida(choices: XlsformEditorSheet, madre: string): string {
  const base = `filtro_${madre}`.replace(/[^\w]/g, "_");
  let nombre = base;
  for (let i = 2; choices.columns.includes(nombre) && i < 100; i += 1) nombre = `${base}_${i}`;
  return nombre;
}

/** Columnas de choices que no pueden ser la de una cascada: identifican, rotulan o adjuntan medios a la opción. */
const NO_ES_FILTRO = /^(list_name|name|label|hint|image|audio|video|big-image|media)(::|$)/i;

/**
 * Columna de choices que ya trae, para la lista hija, códigos de la madre (la que se pegó o vino del Banco): sus
 * celdas llenas son, casi todas, respuestas de la madre. La de más opciones asignadas; null si ninguna sirve. Así el
 * asistente no propone una columna nueva y vacía cuando la asignación ya está hecha.
 */
export function columnaYaLlena(choices: XlsformEditorSheet, listaHija: string, codigosMadre: readonly string[]): { columna: string; asignadas: number } | null {
  const iL = choices.columns.indexOf("list_name");
  if (iL < 0 || !codigosMadre.length) return null;
  const madre = new Set(codigosMadre);
  const filas = choices.rows.filter((r) => (r[iL] ?? "").trim() === listaHija);
  let mejor: { columna: string; asignadas: number } | null = null;
  choices.columns.forEach((columna, i) => {
    if (NO_ES_FILTRO.test(columna)) return;
    let llenas = 0, deLaMadre = 0;
    for (const r of filas) {
      const v = (r[i] ?? "").trim();
      if (!v) continue;
      llenas += 1;
      if (v.split(/\s+/).every((t) => madre.has(t))) deLaMadre += 1;
    }
    // Casi todas: una columna con unos pocos códigos sueltos o con texto libre no es la de la cascada.
    if (!deLaMadre || deLaMadre < llenas * 0.8) return;
    if (!mejor || deLaMadre > mejor.asignadas) mejor = { columna, asignadas: deLaMadre };
  });
  return mejor;
}

/** Códigos de las respuestas de la pregunta `nombre`: los de su lista en choices (vacío si no es de selección). */
export function codigosDeRespuestas(wb: Pick<XlsformEditorWorkbook, "survey" | "choices">, nombre: string): string[] {
  const iT = wb.survey.columns.indexOf("type"), iN = wb.survey.columns.indexOf("name");
  const fila = iT < 0 || iN < 0 ? undefined : wb.survey.rows.find((r) => (r[iN] ?? "").trim() === nombre);
  const lista = fila ? parseType(fila[iT] ?? "").listName : "";
  const cL = wb.choices.columns.indexOf("list_name"), cN = wb.choices.columns.indexOf("name");
  if (!lista || cL < 0 || cN < 0) return [];
  return wb.choices.rows.filter((r) => (r[cL] ?? "").trim() === lista).map((r) => (r[cN] ?? "").trim()).filter(Boolean);
}

/** Columnas de choices que podrían guardar la respuesta de una cascada (para elegir en el asistente). */
export function columnasPosibles(choices: XlsformEditorSheet): string[] {
  return choices.columns.filter((c) => !NO_ES_FILTRO.test(c));
}

function conColumna(hoja: XlsformEditorSheet, columna: string): XlsformEditorSheet {
  if (hoja.columns.includes(columna)) return hoja;
  return { ...hoja, columns: [...hoja.columns, columna], rows: hoja.rows.map((r) => [...r, ""]) };
}

/** Valores actuales de la columna para la lista hija (para editar un filtro existente). */
export function asignacionesActuales(choices: XlsformEditorSheet, lista: string, columna: string): Record<string, string> {
  const iL = choices.columns.indexOf("list_name"), iN = choices.columns.indexOf("name"), iC = choices.columns.indexOf(columna);
  if (iL < 0 || iN < 0 || iC < 0) return {};
  const out: Record<string, string> = {};
  for (const r of choices.rows) if ((r[iL] ?? "").trim() === lista) out[(r[iN] ?? "").trim()] = (r[iC] ?? "").trim();
  return out;
}

/** Escribe la cascada: la columna en `choices` para la lista hija y el `choice_filter` de la fila hija. */
export function aplicarCascada(wb: XlsformEditorWorkbook, filaHija: number, lista: string, c: Cascada): XlsformEditorWorkbook {
  const choices = conColumna(wb.choices, c.columna);
  const iL = choices.columns.indexOf("list_name"), iN = choices.columns.indexOf("name"), iC = choices.columns.indexOf(c.columna);
  const filasChoices = choices.rows.map((r) => {
    if ((r[iL] ?? "").trim() !== lista) return r;
    const codigo = (r[iN] ?? "").trim();
    if (!(codigo in c.asignaciones)) return r;
    const fila = [...r];
    fila[iC] = c.asignaciones[codigo];
    return fila;
  });
  const survey = conColumna(wb.survey, "choice_filter");
  const iF = survey.columns.indexOf("choice_filter");
  const filasSurvey = survey.rows.map((r, i) => {
    if (i !== filaHija) return r;
    const fila = [...r];
    fila[iF] = c.madreMultiple ? `selected(\${${c.madre}}, ${c.columna})` : `${c.columna}=\${${c.madre}}`;
    return fila;
  });
  return { ...wb, choices: { ...choices, rows: filasChoices }, survey: { ...survey, rows: filasSurvey } };
}

/** ¿La pregunta `nombre` de survey es de selección múltiple? */
export function esSeleccionMultiple(survey: XlsformEditorSheet, nombre: string): boolean {
  const iT = survey.columns.indexOf("type"), iN = survey.columns.indexOf("name");
  if (iT < 0 || iN < 0) return false;
  const fila = survey.rows.find((r) => (r[iN] ?? "").trim() === nombre);
  return /^select_multiple\b/.test((fila?.[iT] ?? "").trim());
}

/** Quita el filtro de la pregunta (deja la columna de `choices`: otra pregunta puede usarla). */
export function quitarCascada(wb: XlsformEditorWorkbook, filaHija: number): XlsformEditorWorkbook {
  const iF = wb.survey.columns.indexOf("choice_filter");
  if (iF < 0) return wb;
  return { ...wb, survey: { ...wb.survey, rows: wb.survey.rows.map((r, i) => (i === filaHija ? r.map((v, k) => (k === iF ? "" : v)) : r)) } };
}
