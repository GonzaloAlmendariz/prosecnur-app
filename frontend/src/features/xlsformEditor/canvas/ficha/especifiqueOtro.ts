// "Otro, especifique" en un paso (2026-12-09, recorrido del capítulo 01, "La opción Otro"). El especifique son dos
// piezas: la opción "Otro material" en la lista y, después de la pregunta, una de texto corto que solo aparece si se
// marcó esa opción. La guía las arma a mano (pregunta nueva, texto, código y rama en el Mapa); aquí la ficha detecta la
// opción y escribe la pregunta con su condición. Lógica pura sobre el borrador del workbook.

import { getCell, insertRecord } from "../../parsing/sheetUtils";
import { parseType } from "../../parsing/parseType";
import { nombreLibre } from "../../listas/listasModel";
import type { CatalogSummary, XlsformEditorSheet, XlsformEditorWorkbook } from "../../types";

export type OpcionOtro = { codigo: string; etiqueta: string };

const ES_OTRO = /^(otr[oa]s?|other)\b/i;

/** La opción "Otro…" de la lista (la primera cuyo texto empieza con Otro, Otra u Other), o null. */
export function opcionOtro(catalogs: readonly CatalogSummary[], lista: string): OpcionOtro | null {
  const o = catalogs.find((c) => c.listName === lista)?.items.find((x) => ES_OTRO.test((x.label || "").trim()));
  return o ? { codigo: o.name, etiqueta: o.label } : null;
}

/** La condición que abre el especifique: igual a la opción (única) o la incluye (múltiple). */
export function condicionDeOtro(pregunta: string, codigo: string, multiple: boolean): string {
  return multiple ? `selected(\${${pregunta}}, '${codigo}')` : `\${${pregunta}} = '${codigo}'`;
}

/** ¿Alguna fila ya se abre con esa opción? (`${q} = 'cod'` o `selected(${q}, 'cod')` en su relevant). */
export function yaTieneEspecifique(survey: XlsformEditorSheet, pregunta: string, codigo: string): boolean {
  const iR = survey.columns.indexOf("relevant");
  if (iR < 0) return false;
  const q = pregunta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const c = codigo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(\\$\\{${q}\\}\\s*=\\s*['"]${c}['"])|(selected\\(\\s*\\$\\{${q}\\}\\s*,\\s*['"]${c}['"]\\s*\\))`);
  return survey.rows.some((r) => re.test(r[iR] ?? ""));
}

/**
 * Inserta, justo después de la pregunta de la fila `fila`, la de texto corto que especifica la opción Otro. Devuelve
 * la fila nueva, o null si la pregunta no es de selección con lista.
 */
export function agregarEspecifique(draft: XlsformEditorWorkbook, fila: number, otro: OpcionOtro): number | null {
  const tipo = parseType(getCell(draft.survey, fila, "type"));
  if (tipo.base !== "select_one" && tipo.base !== "select_multiple") return null;
  const pregunta = getCell(draft.survey, fila, "name").trim();
  if (!pregunta) return null;
  const iN = draft.survey.columns.indexOf("name");
  const ocupados = new Set(draft.survey.rows.map((r) => (r[iN] ?? "").trim()));
  const nombre = nombreLibre(`${pregunta}_otro`, ocupados);
  const nueva = fila + 1;
  insertRecord(draft.survey, nueva, {
    type: "text",
    name: nombre,
    label: `Especifique: ${otro.etiqueta.replace(/\s*\(especifique\)\s*$/i, "")}`,
    relevant: condicionDeOtro(pregunta, otro.codigo, tipo.base === "select_multiple"),
  });
  return nueva;
}
