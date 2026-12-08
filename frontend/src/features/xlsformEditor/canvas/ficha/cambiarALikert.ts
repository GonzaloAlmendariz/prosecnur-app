// "Escala Likert" en el menú del tipo (pedido de Gonzalo, 2026-12-08): la pregunta pasa a selección única con la
// apariencia likert en una sola edición del formulario. Conserva la lista si ya tenía una; si no, toma la escala de
// acuerdo del banco, igual que el alta "Escala Likert" del menú "+".

import { buildType, parseType } from "../../parsing/parseType";
import { rowToRecord, setCell } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";
import { agregarListas, listasDeEntrada } from "../../banco/modeloBanco";
import { conApariencia } from "./modeloFicha";

export function cambiarALikert(draft: XlsformEditorWorkbook, rowIndex: number): void {
  const fila = rowToRecord(draft.survey, rowIndex);
  const actual = parseType(fila.type ?? "");
  let lista = actual.listName;
  if (!lista) {
    const { workbook, listas } = agregarListas(draft, listasDeEntrada("acuerdo", { territorio: null, paises: null }) ?? []);
    draft.choices = workbook.choices;
    lista = listas[0]?.nombre ?? "acuerdo";
  }
  setCell(draft.survey, rowIndex, "type", buildType("select_one", lista, actual.orOther));
  setCell(draft.survey, rowIndex, "appearance", conApariencia("select_one", fila.appearance ?? "", "likert"));
}

/** Volver de "Escala Likert" a selección única quita solo la apariencia likert. */
export function quitarLikert(draft: XlsformEditorWorkbook, rowIndex: number): void {
  const fila = rowToRecord(draft.survey, rowIndex);
  setCell(draft.survey, rowIndex, "appearance", conApariencia("select_one", fila.appearance ?? "", ""));
}
