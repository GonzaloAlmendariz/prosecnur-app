import { describe, expect, it } from "vitest";
import { normalizeUniversityAulasConfig } from "../study";
import { DEFAULT_UNIVERSITY_AULAS_CONFIG } from "../constants";

/** P5 de la evaluación del 09-12-2026: un estudio de aulas nuevo no nace con la semilla fija de siempre. */
describe("semilla de un estudio de aulas nuevo", () => {
  it("es una semilla válida y la misma en toda la sesión", () => {
    const a = normalizeUniversityAulasConfig(null).semilla;
    expect(Number.isInteger(a)).toBe(true);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(2147483647);
    expect(normalizeUniversityAulasConfig({} as never).semilla).toBe(a);
  });

  it("una config que ya existe sin semilla conserva la de siempre", () => {
    expect(normalizeUniversityAulasConfig({ monte_carlo_n: 200 } as never).semilla).toBe(DEFAULT_UNIVERSITY_AULAS_CONFIG.semilla);
  });

  it("la semilla guardada manda", () => {
    expect(normalizeUniversityAulasConfig({ semilla: 77 } as never).semilla).toBe(77);
  });
});
