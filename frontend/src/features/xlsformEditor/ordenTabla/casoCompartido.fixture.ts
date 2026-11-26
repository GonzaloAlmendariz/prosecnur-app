// El caso compartido con el motor R (api/tests/testthat/fixtures/orden_tabla_caso.json, lo posee el lead): el mismo
// formulario y los mismos nombres esperados en testthat y en vitest. Se lee del disco; no se copia.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { XlsformEditorWorkbook } from "../types";

type Hoja = { columns: string[]; rows: string[][] };
type Esperado = { maximo: number; ordenables: string[]; nombres: string[]; analizables: string[]; auxiliares: string[] };
type Caso = { survey: Hoja; choices: Hoja; settings: Hoja; esperado: Record<"p2" | "p9", Esperado> };

const RUTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../api/tests/testthat/fixtures/orden_tabla_caso.json");

export const CASO: Caso = JSON.parse(readFileSync(RUTA, "utf8")) as Caso;

/** Un workbook nuevo con el caso (copias: cada prueba puede mutarlo). */
export function workbookDelCaso(): XlsformEditorWorkbook {
  const copia = (h: Hoja, name: string) => ({ name, columns: [...h.columns], rows: h.rows.map((r) => [...r]) });
  return { survey: copia(CASO.survey, "survey"), choices: copia(CASO.choices, "choices"), settings: copia(CASO.settings, "settings") };
}
