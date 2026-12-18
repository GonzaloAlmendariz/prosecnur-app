import { describe, expect, it } from "vitest";

import { contraste, diferencia, paresConfundidos, rgbDe, simular } from "./legibilidad";
import { muestrasDePaleta, TIPOS_DE_PALETA } from "./paletas";

describe("contraste de WCAG 2", () => {
  it("negro sobre blanco es 21 y un color consigo mismo, 1", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contraste("#fff", "#ffffff")).toBe(1);
    // Valor de referencia de WebAIM: #767676 sobre blanco, 4.54.
    expect(contraste("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(contraste("rojo", "#ffffff")).toBeNull();
  });
});

describe("simulación de la visión del color", () => {
  it("el rojo y el verde puros se acercan con deuteranopía; el gris no cambia", () => {
    const rojo = rgbDe("#d62728")!;
    const verde = rgbDe("#2ca02c")!;
    expect(diferencia(simular(rojo, "deuteranopia"), simular(verde, "deuteranopia"))).toBeLessThan(diferencia(rojo, verde) / 3);
    expect(simular(rgbDe("#808080")!, "protanopia")).toEqual([128, 128, 128]);
  });

  it("un par que se distingue a la vista común y no con deuteranopía se reporta; uno que no se distingue nunca, no", () => {
    expect(paresConfundidos(["#d62728", "#2ca02c"]).map((p) => p.vision)).toContain("deuteranopia");
    expect(paresConfundidos(["#081f5c", "#081f5d"])).toEqual([]);
  });
});

/**
 * Paletas de la casa (`paletas.ts`) contra la regla: un par no vecino que se confunde con alguna visión atípica. La
 * categórica de Paul Tol, la de azules, la secuencial y la divergente pasan. La del tablero y la escala tienen pares
 * que se confunden: cambiar un color de la casa es decisión de Gonzalo, así que esta prueba los fija tal como están y
 * falla si cambian, para que el cambio se vea.
 */
describe("paletas de la casa", () => {
  const confundidosNoVecinos = (colores: string[]) =>
    paresConfundidos(colores)
      .filter((p) => Math.abs(colores.indexOf(p.a) - colores.indexOf(p.b)) > 1)
      .map((p) => `${p.a} ${p.b} ${p.vision}`);

  for (const tipo of TIPOS_DE_PALETA.filter((x) => x !== "tablero" && x !== "escala")) {
    it(`${tipo}: ningún par no vecino se confunde, de 2 a 7 colores`, () => {
      for (const k of [2, 3, 4, 5, 6, 7]) expect(confundidosNoVecinos(muestrasDePaleta(tipo, k).map((c) => c.hex.toLowerCase()))).toEqual([]);
    });
  }

  it("tablero: con cinco o más opciones, el ocre y la mostaza se confunden con deuteranopía", () => {
    expect(confundidosNoVecinos(muestrasDePaleta("tablero", 4).map((c) => c.hex.toLowerCase()))).toEqual([]);
    expect(confundidosNoVecinos(muestrasDePaleta("tablero", 6).map((c) => c.hex.toLowerCase()))).toEqual(["#c8742b #b0921a deuteranopia"]);
  });

  it("escala: desde cuatro puntos, el naranja del desacuerdo y el verde claro del acuerdo se confunden con protanopía", () => {
    expect(confundidosNoVecinos(muestrasDePaleta("escala", 3).map((c) => c.hex.toLowerCase()))).toEqual([]);
    expect(confundidosNoVecinos(muestrasDePaleta("escala", 5).map((c) => c.hex.toLowerCase()))).toEqual(["#f4b183 #add493 protanopia"]);
  });
});
