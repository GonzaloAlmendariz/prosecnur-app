// El historial de deshacer vivía en el componente: abrir otro módulo un momento lo borraba y una pregunta eliminada ya
// no se podía recuperar. Aquí queda el de cada cuestionario mientras el proyecto esté abierto. No se guarda en disco.

import type { XlsformEditorWorkbook } from "../types";
import { mismoContenido } from "./copiaDelEquipo";
import { canRedoUndoStack, canUndoUndoStack, currentUndoStack, replaceUndoStack, type UndoStack } from "./undoStack";

export type Historial = UndoStack<XlsformEditorWorkbook | null>;

let proyecto = "";
const historiales = new Map<string, Historial>();

export function recordarHistorial(claveProyecto: string, formId: string, historial: Historial): void {
  if (claveProyecto !== proyecto) {
    proyecto = claveProyecto;
    historiales.clear();
  }
  historiales.set(formId, historial);
}

/** El historial del cuestionario que se abre. Si cambió por otra vía, los pasos anteriores ya no llevan a lo que hay
 *  en pantalla: se descartan y `descartado` lo dice, para que el botón explique por qué no deshace. */
export function historialAlAbrir(
  claveProyecto: string,
  formId: string,
  libro: XlsformEditorWorkbook,
): { historial: Historial | null; descartado: boolean } {
  const previo = claveProyecto === proyecto ? historiales.get(formId) : undefined;
  if (!previo || !(canUndoUndoStack(previo) || canRedoUndoStack(previo))) return { historial: null, descartado: false };
  const actual = currentUndoStack(previo);
  if (!actual || !mismoContenido(actual, libro)) {
    historiales.delete(formId);
    return { historial: null, descartado: true };
  }
  return { historial: replaceUndoStack(previo, libro), descartado: false };
}
