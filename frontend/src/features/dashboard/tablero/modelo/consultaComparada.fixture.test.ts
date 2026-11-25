/**
 * Consulta comparada con el fixture compartido (contrato de escenas, sección 6, test 5; contrato comparar-guardar-
 * publicar, 4.2): los mismos casos que lee `api/tests/testthat/test-dashboard-tablero-escenas-paridad.R`. Cada caso trae
 * el bloque, la pregunta de comparar, el motivo con la regla única, la vía y, solo en la vía del cruce, la consulta
 * comparada.
 *
 * Lee `escenas-consultas-comparadas.json` si ya es la versión de la tanda 8 (sus casos dicen la vía); si no, la nueva,
 * `escenas-consultas-comparadas.nuevo.json`, que la reemplaza cuando entren los dos lados.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { consultaComparada, esComparable, motivoSinComparar, viaDeComparar, type MotivoSinComparar, type ViaDeComparar } from "./consultaComparada";
import type { Bloque, Consulta } from "./tipos";

type Caso = {
  nombre: string;
  bloque: Pick<Bloque, "tipo" | "consulta">;
  comparar: string;
  esperado: Consulta | null;
  motivo: MotivoSinComparar | null;
  via?: ViaDeComparar | null;
};

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const DIR = path.join(RAIZ, "api/tests/testthat/fixtures/tablero");
const leer = (archivo: string): Caso[] => (JSON.parse(readFileSync(path.join(DIR, archivo), "utf8")) as { casos: Caso[] }).casos;
const DEFINITIVO = existsSync(path.join(DIR, "escenas-consultas-comparadas.json")) ? leer("escenas-consultas-comparadas.json") : [];
const CASOS = DEFINITIVO.length && DEFINITIVO.every((c) => "via" in c) ? DEFINITIVO : leer("escenas-consultas-comparadas.nuevo.json");

describe("consulta comparada: fixture compartido con R", () => {
  it("el fixture tiene casos de las dos clases y de cada vía", () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(26);
    expect(CASOS.some((c) => c.esperado !== null)).toBe(true);
    expect(CASOS.some((c) => c.motivo !== null)).toBe(true);
    expect(new Set(CASOS.map((c) => c.via ?? null))).toEqual(new Set(["cruce", "grupos", "items", "mapas", "paneles_o_sustitucion", null]));
  });

  // Casos con una forma que el documento no admite: se marcan con su razón y se reportan al lead, no se ajustan.
  const MAL_FORMADOS: Readonly<Record<string, string>> = {
    "fila de cifras con un ítem de porcentaje se compara por ítems":
      "su ítem no trae medida ni variables ({id, etiqueta, codigo}): normItem lo rechaza con E_TABLERO_MEDIDA y la vía no se puede decidir. Con la forma real del ítem (medida frecuencia, una variable) la vía es items: lo fija consultaComparada.test.ts.",
  };
  it.skip.each(CASOS.filter((c) => MAL_FORMADOS[c.nombre]).map((c) => [c.nombre, MAL_FORMADOS[c.nombre]] as const))("%s (se omite porque %s)", () => undefined);

  it.each(CASOS.filter((c) => !MAL_FORMADOS[c.nombre]).map((c) => [c.nombre, c] as const))("%s", (_nombre, caso) => {
    expect(motivoSinComparar(caso.bloque)).toBe(caso.motivo);
    expect(esComparable(caso.bloque)).toBe(caso.motivo === null);
    expect(viaDeComparar(caso.bloque)).toBe(caso.via ?? null);
    if (caso.esperado === null) return;
    const consulta = caso.bloque.consulta as Consulta;
    expect(consultaComparada(consulta, caso.comparar)).toEqual(caso.esperado);
    // El orden de las claves también es el de R: la consulta guardada no se reordena.
    expect(Object.keys(consultaComparada(consulta, caso.comparar))).toEqual(Object.keys(caso.esperado));
  });
});
