/**
 * Tablero de prueba de los recorridos: el fixture que comparten testthat y vitest
 * (`documento-v1-completo.json`), normalizado. Solo lo importan los tests.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { normalizarTablero } from "../modelo/normalizar";
import type { Tablero } from "../modelo/tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
export const FIXTURE_TABLERO = path.resolve(aqui, "../../../../../../api/tests/testthat/fixtures/tablero/documento-v1-completo.json");

export function tableroDePrueba(): Tablero {
  return normalizarTablero(JSON.parse(readFileSync(FIXTURE_TABLERO, "utf8")));
}
