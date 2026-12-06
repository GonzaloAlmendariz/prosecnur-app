// Columnas extra de choices en "Listas de opciones" (contraste del manual, 2026-12-02): las que usan los filtros en
// cascada (provincia, región). Se muestran y se editan en la lista si alguna opción de esa lista tiene un valor, o si
// un filtro de una pregunta con esa lista la lee aunque todavía esté vacía (B5, 2026-12-06). Las imágenes, los idiomas
// y la capa de papel no van aquí.

import { cloneWorkbook, rowToRecord, setCell } from "../parsing/sheetUtils";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";

const PROPIAS = /^(list_name|name|label(::.*)?|image(::.*)?|big-image(::.*)?|media::.*|audio(::.*)?|video(::.*)?|paper_.*)$/i;

const PALABRAS = new Set(["and", "or", "not", "div", "mod", "true", "false"]);

/**
 * Columnas de choices que lee el filtro (`choice_filter`) de alguna pregunta con la lista: los nombres sueltos, sin
 * `${…}`, textos entre comillas ni funciones. `provincia = ${dep}` lee `provincia`.
 */
export function columnasDeFiltro(survey: XlsformEditorSheet, listName: string): string[] {
  const out = new Set<string>();
  survey.rows.forEach((_, i) => {
    const r = rowToRecord(survey, i);
    const partes = (r.type ?? "").trim().split(/\s+/);
    if (partes[1] !== listName) return;
    const limpio = (r.choice_filter ?? "").replace(/\$\{[^}]*\}/g, " ").replace(/'[^']*'|"[^"]*"/g, " ");
    for (const m of limpio.matchAll(/[A-Za-z_][\w.-]*(?:::[\w-]+)?/g)) {
      const nombre = m[0];
      const tras = limpio.slice((m.index ?? 0) + nombre.length).trimStart();
      if (tras.startsWith("(") || PALABRAS.has(nombre) || PROPIAS.test(nombre)) continue;
      out.add(nombre);
    }
  });
  return [...out];
}

/** Columnas extra con algún valor en las opciones de la lista, más las que lee un filtro aunque estén vacías. */
export function columnasExtra(choices: XlsformEditorSheet, listName: string, survey?: XlsformEditorSheet): string[] {
  const filas = choices.rows.map((_, i) => rowToRecord(choices, i)).filter((r) => (r.list_name ?? "").trim() === listName);
  const llenas = choices.columns.filter((c) => c.trim() && !PROPIAS.test(c.trim()) && filas.some((r) => (r[c] ?? "").trim() !== ""));
  const delFiltro = survey ? columnasDeFiltro(survey, listName).filter((c) => !llenas.includes(c)) : [];
  return [...llenas, ...delFiltro];
}

export const valorExtra = (choices: XlsformEditorSheet, fila: number, columna: string) => (rowToRecord(choices, fila)[columna] ?? "").trim();

/** El libro con el valor de una columna extra cambiado en una opción. */
export function conValorExtra(workbook: XlsformEditorWorkbook, fila: number, columna: string, valor: string): XlsformEditorWorkbook {
  const next = cloneWorkbook(workbook);
  setCell(next.choices, fila, columna, valor.trim());
  return next;
}
