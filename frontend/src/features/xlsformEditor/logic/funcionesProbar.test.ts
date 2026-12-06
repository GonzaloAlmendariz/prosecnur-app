// Funciones que Probar evalúa además de las de comparación (E1, 2026-12-06): texto, números, máximo entre valores
// sueltos y distancia. Antes cada una dejaba el cálculo como "no evaluable".
import { describe, expect, test } from "vitest";
import { evaluarCalculo } from "./probarCalculo";

const D = "$";
const vale = (expr: string, r: Record<string, string> = {}) => evaluarCalculo(expr, r);

describe("funciones de Probar", () => {
  test("texto", () => {
    expect(vale(`substr(${D}{dni}, 0, 2)`, { dni: "45871234" })).toEqual({ estado: "ok", valor: "45" });
    expect(vale(`if(contains(${D}{c}, '@'), 'si', 'no')`, { c: "a@b.pe" })).toEqual({ estado: "ok", valor: "si" });
    expect(vale(`if(starts-with(${D}{u}, '15'), 'Lima', 'otro')`, { u: "150101" })).toEqual({ estado: "ok", valor: "Lima" });
  });
  test("números", () => {
    expect(vale(`abs(${D}{a} - ${D}{b})`, { a: "3", b: "10" })).toEqual({ estado: "ok", valor: "7" });
    expect(vale(`pow(${D}{a}, 2)`, { a: "4" })).toEqual({ estado: "ok", valor: "16" });
    expect(vale(`floor(${D}{a})`, { a: "4.7" })).toEqual({ estado: "ok", valor: "4" });
    expect(vale(`max(${D}{a}, ${D}{b}, 5)`, { a: "3", b: "8" })).toEqual({ estado: "ok", valor: "8" });
  });
  test("distancia entre dos puntos, en metros", () => {
    const r = vale(`round(distance(${D}{a}, ${D}{b}), 0)`, { a: "-12.0464 -77.0428 0 5", b: "-12.0564 -77.0428 0 5" });
    expect(r.estado).toBe("ok");
    expect(Number((r as { valor: string }).valor)).toBeGreaterThan(1100);
    expect(Number((r as { valor: string }).valor)).toBeLessThan(1120);
  });
});
