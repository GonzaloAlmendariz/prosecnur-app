// Duplicar un formulario de la biblioteca (E7 del contraste con el manual; decisión de Gonzalo del 2026-12-01:
// "activarlo"). La copia es un formulario nuevo: mismo contenido, título con "(copia)" y form_id con "_copia", para
// que publicar la copia no pise la publicación del original.

import type { XlsformEditorWorkbook } from "../types";

function celda(hoja: XlsformEditorWorkbook["settings"], columna: string): { fila: number; col: number } | null {
  const col = hoja.columns.findIndex((c) => c.trim().toLowerCase() === columna);
  if (col < 0 || !hoja.rows.length) return null;
  return { fila: 0, col };
}

/** Copia del workbook con el título y el form_id marcados como copia. No toca el original. */
export function workbookDuplicado(original: XlsformEditorWorkbook, nombre: string): XlsformEditorWorkbook {
  const copia: XlsformEditorWorkbook = JSON.parse(JSON.stringify(original));
  const settings = copia.settings;
  if (!settings.rows.length) settings.rows.push(settings.columns.map(() => ""));
  const titulo = celda(settings, "form_title");
  const tituloBase = (titulo ? String(settings.rows[0]![titulo.col] ?? "") : "").trim() || nombre.trim();
  if (titulo) settings.rows[0]![titulo.col] = `${tituloBase} (copia)`;
  else {
    settings.columns.push("form_title");
    settings.rows.forEach((r, i) => r.push(i === 0 ? `${tituloBase} (copia)` : ""));
  }
  const id = celda(settings, "form_id");
  if (id) {
    const actual = String(settings.rows[0]![id.col] ?? "").trim();
    if (actual) settings.rows[0]![id.col] = `${actual}_copia`;
  }
  return copia;
}
