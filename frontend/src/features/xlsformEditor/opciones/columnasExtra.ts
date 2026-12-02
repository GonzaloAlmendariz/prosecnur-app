// Columnas extra de choices en "Listas de opciones" (contraste del manual, 2026-12-02): las que usan los filtros en
// cascada (provincia, región). Se muestran y se editan en la lista si alguna opción de esa lista tiene un valor. Las
// imágenes, los idiomas y la capa de papel no van aquí.

import { cloneWorkbook, rowToRecord, setCell } from "../parsing/sheetUtils";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";

const PROPIAS = /^(list_name|name|label(::.*)?|image(::.*)?|big-image(::.*)?|media::.*|audio(::.*)?|video(::.*)?|paper_.*)$/i;

/** Columnas extra con algún valor en las opciones de la lista. */
export function columnasExtra(choices: XlsformEditorSheet, listName: string): string[] {
  const filas = choices.rows.map((_, i) => rowToRecord(choices, i)).filter((r) => (r.list_name ?? "").trim() === listName);
  return choices.columns.filter((c) => c.trim() && !PROPIAS.test(c.trim()) && filas.some((r) => (r[c] ?? "").trim() !== ""));
}

export const valorExtra = (choices: XlsformEditorSheet, fila: number, columna: string) => (rowToRecord(choices, fila)[columna] ?? "").trim();

/** El libro con el valor de una columna extra cambiado en una opción. */
export function conValorExtra(workbook: XlsformEditorWorkbook, fila: number, columna: string, valor: string): XlsformEditorWorkbook {
  const next = cloneWorkbook(workbook);
  setCell(next.choices, fila, columna, valor.trim());
  return next;
}
