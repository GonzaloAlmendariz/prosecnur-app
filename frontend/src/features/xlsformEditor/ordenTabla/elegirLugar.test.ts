import { describe, expect, it } from "vitest";
import { elegirLugar } from "./TablaDeLoMarcado";

describe("elegir un lugar en Probar (H15)", () => {
  it("cada opción toma un lugar", () => {
    expect(elegirLugar({}, "a", 1)).toEqual({ a: 1 });
  });
  it("un lugar no se repite: la opción que lo tenía queda sin lugar", () => {
    expect(elegirLugar({ a: 1, b: 2 }, "c", 1)).toEqual({ b: 2, c: 1 });
  });
  it("cambiar el lugar de una opción libera el anterior", () => {
    expect(elegirLugar({ a: 1, b: 2 }, "a", 3)).toEqual({ b: 2, a: 3 });
  });
});
