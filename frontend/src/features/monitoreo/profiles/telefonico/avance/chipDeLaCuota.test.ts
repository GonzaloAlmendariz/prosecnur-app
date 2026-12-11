import { describe, expect, it } from "vitest";
import { chipDeLaCuota } from "./CuotasFaltante";

describe("el chip de la cuota no contradice al ritmo", () => {
  it("con el campo cerrado y faltante dice No cumplió, no En curso", () => {
    expect(chipDeLaCuota("en-curso", { estado: "cerrado" })).toEqual({ label: "No cumplió", tone: "danger" });
  });
  it("abierto y sin alcanzar, Atrasada; cumplida, Cumple; abierta y alcanza, En curso", () => {
    expect(chipDeLaCuota("en-curso", { estado: "no-alcanza", necesario: 5, actual: 2 }).label).toBe("Atrasada");
    expect(chipDeLaCuota("cumple", { estado: "cumplida" }).label).toBe("Cumple");
    expect(chipDeLaCuota("en-curso", { estado: "alcanza", necesario: 2, actual: 5 }).label).toBe("En curso");
  });
});
