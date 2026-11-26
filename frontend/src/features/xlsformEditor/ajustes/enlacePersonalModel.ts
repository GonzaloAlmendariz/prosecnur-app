// Enlace personal por correo (ADR 0150 §4 y punto 6): cuando la encuesta sale
// por correo con un enlace propio para cada persona, el formulario de Kobo
// necesita un campo oculto `t` que el enlace llena. Va en la raíz del
// formulario, fuera de grupos y repeticiones, porque el enlace apunta a
// `/<raíz>/t` y dentro de un grupo la ruta cambia. Un interruptor del
// formulario escribe o quita esa fila, como los de Calidad de campo.

import type { XlsformEditorWorkbook } from "../types";
import { deleteRow, getCell, insertRecord } from "../parsing/sheetUtils";
import { esMetadato } from "../kit/tiposPregunta";

/** El nombre por defecto del campo en una campaña de correo (`.CMAIL_ENLACE_VARIABLE_DEFAULT`). */
export const NOMBRE_ENLACE = "t";

export type EnlacePersonal =
  | { estado: "apagado" }
  | { estado: "activo" }
  /** Ya hay una fila `t` que el enlace no puede llenar; el interruptor no la toca. */
  | { estado: "conflicto"; causa: string };

const tipo = (wb: XlsformEditorWorkbook, i: number) => (getCell(wb.survey, i, "type") ?? "").trim().toLowerCase();
const base = (wb: XlsformEditorWorkbook, i: number) => tipo(wb, i).split(/\s+/)[0] ?? "";
const abre = (t: string) => /^begin[\s_]+(group|repeat)\b/.test(t);
const cierra = (t: string) => /^end[\s_]+(group|repeat)\b/.test(t);

/** Fila del campo `t` y si está dentro de un grupo o repetición. */
function filaDelCampo(wb: XlsformEditorWorkbook): { i: number; enGrupo: boolean } | null {
  let nivel = 0;
  for (let i = 0; i < wb.survey.rows.length; i += 1) {
    const t = tipo(wb, i);
    if ((getCell(wb.survey, i, "name") ?? "").trim() === NOMBRE_ENLACE) return { i, enGrupo: nivel > 0 };
    if (abre(t)) nivel += 1;
    else if (cierra(t)) nivel = Math.max(0, nivel - 1);
  }
  return null;
}

export function leerEnlacePersonal(wb: XlsformEditorWorkbook | null): EnlacePersonal {
  if (!wb) return { estado: "apagado" };
  const fila = filaDelCampo(wb);
  if (!fila) return { estado: "apagado" };
  const b = base(wb, fila.i);
  if (b === "text") {
    return { estado: "conflicto", causa: `Ya hay una pregunta de texto "${NOMBRE_ENLACE}": el enlace la llena, pero quien responde la ve y puede borrarla. Cámbiala a campo oculto.` };
  }
  if (b !== "hidden") {
    return { estado: "conflicto", causa: `Ya hay una pregunta "${NOMBRE_ENLACE}" de otro tipo y el enlace no puede llenarla. Cámbiale el nombre o pásala a campo oculto.` };
  }
  if (fila.enGrupo) {
    return { estado: "conflicto", causa: `El campo "${NOMBRE_ENLACE}" está dentro de un grupo y el enlace no llega a él. Sácalo del grupo, al inicio del formulario.` };
  }
  return { estado: "activo" };
}

/** Índice tras el bloque de automáticos del principio (fuera de grupos): ahí va la fila. */
function despuesDeAutomaticos(wb: XlsformEditorWorkbook): number {
  let i = 0;
  while (i < wb.survey.rows.length && esMetadato(base(wb, i))) i += 1;
  return i;
}

/** Muta el borrador (patrón updateWorkbook). Con conflicto no hace nada: la fila es del autor. */
export function aplicarEnlacePersonal(wb: XlsformEditorWorkbook, activo: boolean): void {
  const estado = leerEnlacePersonal(wb);
  if (estado.estado === "conflicto") return;
  const fila = filaDelCampo(wb);
  if (!activo) { if (fila) deleteRow(wb.survey, fila.i); return; }
  if (!fila) insertRecord(wb.survey, despuesDeAutomaticos(wb), { type: "hidden", name: NOMBRE_ENLACE });
}
