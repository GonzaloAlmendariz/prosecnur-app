// Eliminar un experimento desde la pestaña Experimentos (mejora 2 del contraste con el manual, 2026-12-01). Se borran
// sus filas y su lista propia; no se borra nada si otra pregunta usa una de sus variables (se dice cuál).

import { deleteRow, rowToRecord, setCell } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { sinOrden, type LecturaOrden } from "./modeloOrden";

export type ResultadoQuitar = { ok: true } | { ok: false; motivos: string[] };

const nombreDe = (draft: XlsformEditorWorkbook, i: number) => (rowToRecord(draft.survey, i).name ?? "").trim();

/** Primera fila fuera de `excluidas` que cita alguna de las variables `nombres`, si la hay. */
function usoExterno(draft: XlsformEditorWorkbook, nombres: readonly string[], excluidas: ReadonlySet<number>): string | null {
  for (let i = 0; i < draft.survey.rows.length; i++) {
    if (excluidas.has(i)) continue;
    const fila = draft.survey.rows[i]!;
    const usada = nombres.find((n) => fila.some((c) => (c ?? "").includes("${" + n + "}")));
    if (usada) return `"${nombreDe(draft, i) || `fila ${i + 2}`}" usa "${usada}", que se borraría con el experimento.`;
  }
  return null;
}

/** Borra las filas del experimento y, si nadie más la usa, su lista. */
export function quitarBloque(draft: XlsformEditorWorkbook, filas: readonly number[], lista: string): ResultadoQuitar {
  const quitar = new Set(filas);
  const motivo = usoExterno(draft, [...quitar].map((i) => nombreDe(draft, i)).filter(Boolean), quitar);
  if (motivo) return { ok: false, motivos: [motivo] };
  [...quitar].sort((a, b) => b - a).forEach((i) => deleteRow(draft.survey, i));
  if (lista) {
    const usada = draft.survey.rows.some((_, i) => (rowToRecord(draft.survey, i).type ?? "").trim().split(/\s+/)[1] === lista);
    if (!usada) {
      draft.choices.rows
        .map((_, i) => i)
        .filter((i) => (rowToRecord(draft.choices, i).list_name ?? "").trim() === lista)
        .sort((a, b) => b - a)
        .forEach((i) => deleteRow(draft.choices, i));
    }
  }
  return { ok: true };
}

/** Orden al azar: las preguntas se quedan sin `randomize`/`seed` y se borra la semilla. */
export function quitarOrden(draft: XlsformEditorWorkbook, lectura: LecturaOrden): ResultadoQuitar {
  // Las preguntas del experimento citan la semilla en `parameters`: ese uso no cuenta, se quita con ella.
  const motivo = usoExterno(draft, [nombreDe(draft, lectura.semilla)], new Set([lectura.semilla, ...lectura.preguntas]));
  if (motivo) return { ok: false, motivos: [motivo] };
  for (const i of lectura.preguntas) setCell(draft.survey, i, "parameters", sinOrden(rowToRecord(draft.survey, i).parameters ?? ""));
  deleteRow(draft.survey, lectura.semilla);
  return { ok: true };
}
