// "Usar tabla de lugares" sobre un `rank` importado. En Kobo web el orden por arrastre no deja ordenar, así que la
// ficha del `rank` ofrece pasarlo a la tabla de lugares:
//  - si filtra a lo marcado en una selección múltiple anterior (`selected(${pX}, name)`, patrón de choiceFilters/),
//    se quita la fila `rank` y esa selección pasa a ordenar lo marcado, con el máximo de su `count-selected(.) <= N`;
//  - si no, la propia fila pasa a selección múltiple de la misma lista con `pulso_orden = tabla` y sin tope.

import { leerCascada } from "../choiceFilters/modeloFiltros";
import { parseType } from "../parsing/parseType";
import { SURVEY_COLUMNS_WITH_VAR_REFS, deleteRow, findVarReferences, getCell } from "../parsing/sheetUtils";
import type { BuilderStructure, XlsformEditorWorkbook } from "../types";
import { MAXIMO_LUGARES, marcarOrdenTabla } from "./modeloOrdenTabla";

export type PlanTablaLugares =
  | { modo: "origen"; filaRank: number; nombreRank: string; filaOrigen: number; nombre: string; etiquetaOrigen: string; lista: string; maximo: number | null; referencias: number }
  | { modo: "propia"; filaRank: number; nombre: string; lista: string };

/** El tope de `count-selected(.) <= N` (o `< N`) en una restricción; null si no lo trae o queda fuera de 1 a 10. */
export function maximoDeRestriccion(constraint: string): number | null {
  const m = /count-selected\(\s*\.\s*\)\s*(<=|<)\s*(\d+)/.exec(constraint ?? "");
  if (!m) return null;
  const n = Number(m[2]) - (m[1] === "<" ? 1 : 0);
  return n >= 1 && n <= MAXIMO_LUGARES ? n : null;
}

/** Qué hace "Usar tabla de lugares" sobre la fila; null si la fila no es un `rank`. */
export function planTablaLugares(structure: BuilderStructure | null, survey: XlsformEditorWorkbook["survey"] | null, fila: number): PlanTablaLugares | null {
  const nodo = structure?.byRow.get(fila);
  if (!structure || !nodo || nodo.typeInfo.base !== "rank") return null;
  const lectura = leerCascada(nodo.choiceFilter);
  const madre = lectura && lectura.forma === "marcada" && lectura.columna === "name" && !lectura.siempre.length ? lectura.madre : null;
  const origen = madre ? structure.outline.find((n) => n.name === madre && n.rowIndex < fila) : undefined;
  if (origen && origen.typeInfo.base === "select_multiple") {
    const referencias = survey && nodo.name ? findVarReferences(survey, nodo.name, SURVEY_COLUMNS_WITH_VAR_REFS, fila).length : 0;
    return {
      modo: "origen",
      filaRank: fila,
      nombreRank: nodo.name,
      filaOrigen: origen.rowIndex,
      nombre: origen.name,
      etiquetaOrigen: origen.label || origen.name,
      lista: origen.typeInfo.listName,
      maximo: maximoDeRestriccion(origen.constraint),
      referencias,
    };
  }
  return { modo: "propia", filaRank: fila, nombre: nodo.name, lista: nodo.typeInfo.listName };
}

/** La fila que queda elegida después de aplicar el plan (la de origen, o la propia). */
export function filaTrasTablaLugares(plan: PlanTablaLugares): number {
  if (plan.modo === "propia") return plan.filaRank;
  return plan.filaOrigen < plan.filaRank ? plan.filaOrigen : plan.filaOrigen - 1;
}

/** Aplica el plan sobre el borrador. */
export function aplicarTablaLugares(draft: XlsformEditorWorkbook, plan: PlanTablaLugares): void {
  if (plan.modo === "propia") {
    const lista = parseType(getCell(draft.survey, plan.filaRank, "type")).listName || plan.lista;
    marcarOrdenTabla(draft.survey, plan.filaRank, lista);
    return;
  }
  const lista = parseType(getCell(draft.survey, plan.filaOrigen, "type")).listName || plan.lista;
  marcarOrdenTabla(draft.survey, plan.filaOrigen, lista, plan.maximo);
  deleteRow(draft.survey, plan.filaRank);
}
