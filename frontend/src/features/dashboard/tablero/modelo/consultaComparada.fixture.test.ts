/**
 * Consulta comparada con el fixture compartido (contrato de escenas, sección 6, test 5): los mismos
 * casos que lee `api/tests/testthat/test-dashboard-tablero-escenas-paridad.R`. Cada caso trae el bloque,
 * la pregunta de comparar y, o la consulta comparada, o el motivo por el que el bloque no se compara.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { consultaComparada, esComparable, motivoSinComparar, type MotivoSinComparar } from "./consultaComparada";
import type { Bloque, Consulta } from "./tipos";

type Caso = {
  nombre: string;
  bloque: Pick<Bloque, "tipo" | "consulta">;
  comparar: string;
  esperado: Consulta | null;
  motivo: MotivoSinComparar | null;
};

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const RUTA = path.join(RAIZ, "api/tests/testthat/fixtures/tablero/escenas-consultas-comparadas.json");
const CASOS = (JSON.parse(readFileSync(RUTA, "utf8")) as { casos: Caso[] }).casos;

describe("consulta comparada: fixture compartido con R", () => {
  it("el fixture tiene casos de las dos clases", () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(15);
    expect(CASOS.some((c) => c.esperado !== null)).toBe(true);
    expect(CASOS.some((c) => c.esperado === null)).toBe(true);
  });

  it.each(CASOS.map((c) => [c.nombre, c] as const))("%s", (_nombre, caso) => {
    expect(motivoSinComparar(caso.bloque)).toBe(caso.motivo);
    expect(esComparable(caso.bloque)).toBe(caso.esperado !== null);
    if (caso.esperado === null) return;
    const consulta = caso.bloque.consulta as Consulta;
    expect(consultaComparada(consulta, caso.comparar)).toEqual(caso.esperado);
    // El orden de las claves también es el de R: la consulta guardada no se reordena.
    expect(Object.keys(consultaComparada(consulta, caso.comparar))).toEqual(Object.keys(caso.esperado));
  });
});
