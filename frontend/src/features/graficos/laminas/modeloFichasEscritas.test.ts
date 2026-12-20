import { describe, expect, it } from "vitest";
import { agregarFicha } from "./modeloFichasEscritas";

describe("fichas escritas", () => {
  it("agrega de a uno, sin repetir, y reparte lo pegado con comas", () => {
    const base = ["1"];
    expect(agregarFicha(base, " 88 ")).toEqual(["1", "88"]);
    expect(agregarFicha(base, "1")).toBe(base);
    expect(agregarFicha(base, "   ")).toBe(base);
    expect(agregarFicha(base, "2, 3;2\n99")).toEqual(["1", "2", "3", "99"]);
  });
});
