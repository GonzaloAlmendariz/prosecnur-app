// @vitest-environment happy-dom
/**
 * R20: en una escena, un bloque de barras o de múltiple con rótulos largos pasaba a rótulos de una línea para que
 * entraran todas las filas, y todos terminaban en la misma frase con puntos suspensivos. Un escalón que deja así los
 * rótulos de barras no se usa: los rótulos van en hasta tres líneas y las filas que no caben salen con "y N más".
 */
import { describe, expect, it } from "vitest";
import { escalonCortaRotulos, rotulosCortados } from "./ajuste";

/** Un bloque con un rótulo de la clase dada, cortado o no según su alto medido. */
function bloque(clase: string, cortado: boolean): HTMLElement {
  const articulo = document.createElement("article");
  const rotulo = document.createElement("span");
  rotulo.className = clase;
  rotulo.textContent = "Considera que la atención recibida en el establecimiento respondió por completo a su hogar";
  Object.defineProperty(rotulo, "scrollHeight", { value: cortado ? 48 : 16 });
  Object.defineProperty(rotulo, "clientHeight", { value: 16 });
  articulo.appendChild(rotulo);
  return articulo;
}

describe("rótulos de barras en una lámina (R20)", () => {
  it("un escalón de una línea que corta un rótulo de barras no se usa", () => {
    expect(escalonCortaRotulos("linea", bloque("tb-barra-rot", true))).toBe(true);
    expect(escalonCortaRotulos("minimo", bloque("tb-barra-rot", true))).toBe(true);
  });

  it("el escalón que conserva las líneas siempre se puede usar", () => {
    expect(escalonCortaRotulos("si", bloque("tb-barra-rot", true))).toBe(false);
  });

  it("si el rótulo cabe en una línea, el escalón sí se usa", () => {
    expect(escalonCortaRotulos("linea", bloque("tb-barra-rot", false))).toBe(false);
  });

  it("los rótulos de otros tipos siguen su regla de siempre", () => {
    expect(escalonCortaRotulos("linea", bloque("tb-dona-ley-rot", true))).toBe(false);
    expect(rotulosCortados(bloque("tb-dona-ley-rot", true))).toBe(true);
  });
});
