import { describe, expect, it } from "vitest";
import { duracionLegible } from "./duracion";

describe("duración legible", () => {
  it("bajo la hora, en minutos", () => {
    expect(duracionLegible(240)).toBe("4 min");
    expect(duracionLegible(0)).toBe("0 min");
  });

  it("desde la hora, en horas y minutos, sin separador de miles", () => {
    expect(duracionLegible(1273 * 60)).toBe("21 h 13 min");
    expect(duracionLegible(7384 * 60)).toBe("123 h 4 min");
    expect(duracionLegible(120 * 60)).toBe("2 h");
  });

  it("sin dato, nulo", () => {
    expect(duracionLegible(null)).toBeNull();
    expect(duracionLegible(Number.NaN)).toBeNull();
  });
});
