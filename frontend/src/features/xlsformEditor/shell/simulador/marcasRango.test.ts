import { describe, expect, it } from "vitest";
import { avanceRango, marcasRango } from "./marcasRango";

describe("marcasRango", () => {
  it("rotula cada valor cuando son pocos", () => {
    expect(marcasRango(0, 10, 1).map((m) => m.valor)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(marcasRango(1, 5, 1).map((m) => m.posicion)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(marcasRango(0, 100, 10)).toHaveLength(11);
  });

  it("con muchos valores deja inicio, medio y fin", () => {
    expect(marcasRango(0, 100, 1).map((m) => m.valor)).toEqual([0, 50, 100]);
  });

  it("no inventa un fin que el paso no alcanza", () => {
    const marcas = marcasRango(0, 10, 3);
    expect(marcas.map((m) => m.valor)).toEqual([0, 3, 6, 9]);
    expect(marcas[marcas.length - 1]?.posicion).toBeCloseTo(0.9);
  });

  it("pasos decimales sin ruido de coma flotante", () => {
    expect(marcasRango(0, 1, 0.1).map((m) => m.valor)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  });

  it("rango degenerado", () => {
    expect(marcasRango(5, 5, 1)).toEqual([{ valor: 5, posicion: 0 }]);
  });

  it("avance acotado", () => {
    expect(avanceRango(5, 0, 10)).toBe(0.5);
    expect(avanceRango(20, 0, 10)).toBe(1);
    expect(avanceRango(Number.NaN, 0, 10)).toBe(0);
  });
});
