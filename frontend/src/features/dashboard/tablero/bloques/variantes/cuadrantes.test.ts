import { describe, expect, it } from "vitest";
import { corteDeCuadrantes, mediana } from "./cuadrantes";

describe("matriz de cuadrantes", () => {
  it("corta en la mediana de los puntos sin total y en el total si R lo publicó", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([4, 1, 2, 3])).toBe(2.5);
    expect(mediana([])).toBeNull();
    const puntos = [{ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.1 }, { x: 0.9, y: 0.3 }];
    expect(corteDeCuadrantes(puntos, null, null)).toEqual({ x: 0.4, y: 0.3, origen: "mediana" });
    expect(corteDeCuadrantes(puntos, 0.5, 0.25)).toEqual({ x: 0.5, y: 0.25, origen: "total" });
    expect(corteDeCuadrantes([], null, null)).toBeNull();
  });
});
