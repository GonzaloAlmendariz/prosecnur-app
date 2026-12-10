// @vitest-environment happy-dom
/**
 * Elegir una escena con una tabla larga tardaba más de un segundo: el bloque dejaba fuera sus filas de a una y medía
 * el cuerpo después de cada una. La cuenta se busca por mitades y tiene que dar la misma que recorriendo de a una.
 */
import { describe, expect, it } from "vitest";

import { menosFilasFuera } from "./ajuste";

const filas = (n: number): HTMLElement[] => Array.from({ length: n }, () => document.createElement("li"));
const marcadas = (orden: readonly HTMLElement[]): number => orden.filter((f) => f.dataset.fuera === "si").length;

describe("menosFilasFuera", () => {
  it("da la misma cuenta que dejar fuera de a una, con menos pruebas", () => {
    for (const n of [2, 3, 7, 18, 40]) {
      const tope = n - 1;
      for (let necesarias = 1; necesarias <= tope + 2; necesarias += 1) {
        const orden = filas(n);
        let pruebas = 0;
        const k = menosFilasFuera(orden, tope, () => {
          pruebas += 1;
          return marcadas(orden) >= necesarias;
        });
        expect(k).toBe(Math.min(necesarias, tope));
        expect(marcadas(orden)).toBe(k);
        // Las que salen son las primeras del orden de salida.
        expect(orden.slice(0, k).every((f) => f.dataset.fuera === "si")).toBe(true);
        expect(pruebas).toBeLessThanOrEqual(2 + Math.ceil(Math.log2(Math.max(tope, 1))));
      }
    }
  });

  it("con una sola fila no deja nada fuera", () => {
    const orden = filas(1);
    expect(menosFilasFuera(orden, 0, () => false)).toBe(0);
    expect(marcadas(orden)).toBe(0);
  });
});
