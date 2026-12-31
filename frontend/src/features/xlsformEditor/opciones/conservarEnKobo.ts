// Correcciones que evitan perder respuestas al volver a publicar en Kobo: devolver a una pregunta o a una opción el
// código que ya tenía allí, o mantener oculta una opción que se quitó del formulario.

import { getCell, insertRecord, replaceVarReferences, setCell, SURVEY_COLUMNS_WITH_VAR_REFS, CHOICES_COLUMNS_WITH_VAR_REFS } from "../parsing/sheetUtils";
import { parseType } from "../parsing/parseType";
import type { XlsformEditorWorkbook } from "../types";
import { renombrarCodigoEnCitas } from "./renombrarCodigo";

export type CorreccionParaKobo =
  | { clase: "codigo_pregunta"; de: string; a: string }
  | { clase: "codigo_opcion"; lista: string; de: string; a: string }
  | { clase: "opcion_quitada"; lista: string; de: string; texto: string };

/** Columna de la hoja choices que marca una opción como oculta. No es de la app: Kobo la necesita para el filtro. */
export const COLUMNA_OCULTA = "oculta";
/** Con `not(...)` una opción sin la marca se sigue viendo; `oculta != '1'` la escondería al faltar el dato. */
const FILTRO_OCULTA = `not(${COLUMNA_OCULTA} = '1')`;

/** Aplica la corrección sobre `draft`. Devuelve false si el formulario ya no tiene lo que había que corregir. */
export function conservarEnKobo(draft: XlsformEditorWorkbook, correccion: CorreccionParaKobo): boolean {
  if (correccion.clase === "codigo_pregunta") {
    const { de, a } = correccion;
    const fila = draft.survey.rows.findIndex((_, i) => getCell(draft.survey, i, "name").trim() === a);
    if (fila < 0 || draft.survey.rows.some((_, i) => getCell(draft.survey, i, "name").trim() === de)) return false;
    replaceVarReferences(draft.survey, a, de, [...SURVEY_COLUMNS_WITH_VAR_REFS]);
    replaceVarReferences(draft.choices, a, de, [...CHOICES_COLUMNS_WITH_VAR_REFS]);
    setCell(draft.survey, fila, "name", de);
    return true;
  }
  const { lista, de } = correccion;
  const enLista = (codigo: string) => draft.choices.rows.findIndex((_, i) => (
    getCell(draft.choices, i, "list_name").trim() === lista && getCell(draft.choices, i, "name").trim() === codigo
  ));
  if (enLista(de) >= 0) return false;
  if (correccion.clase === "codigo_opcion") {
    const fila = enLista(correccion.a);
    if (fila < 0) return false;
    renombrarCodigoEnCitas(draft, lista, correccion.a, de, fila);
    setCell(draft.choices, fila, "name", de);
    return true;
  }
  let ultima = -1;
  draft.choices.rows.forEach((_, i) => { if (getCell(draft.choices, i, "list_name").trim() === lista) ultima = i; });
  if (ultima < 0) return false;
  insertRecord(draft.choices, ultima + 1, { list_name: lista, name: de, label: correccion.texto, [COLUMNA_OCULTA]: "1" });
  draft.survey.rows.forEach((_, i) => {
    if (parseType(getCell(draft.survey, i, "type")).listName !== lista) return;
    const actual = getCell(draft.survey, i, "choice_filter").trim();
    if (actual.includes(FILTRO_OCULTA)) return;
    setCell(draft.survey, i, "choice_filter", actual ? `(${actual}) and ${FILTRO_OCULTA}` : FILTRO_OCULTA);
  });
  return true;
}
