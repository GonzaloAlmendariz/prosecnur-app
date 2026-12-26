import { describe, expect, it } from "vitest";
import { cuandoFueElPico } from "./ritmoModel";

describe("cuandoFueElPico", () => {
  it("nombra el día del pico", () => {
    expect(cuandoFueElPico({ "2026-11-09": 30, "2026-11-10": 36 }, 36)).toBe("el 10 nov");
  });

  it("nombra los dos días cuando empatan", () => {
    expect(cuandoFueElPico({ "2026-11-16": 36, "2026-11-09": 30, "2026-11-10": 36 }, 36)).toBe("el 10 nov y el 16 nov");
  });

  it("con más de dos empates dice cuántos días", () => {
    expect(cuandoFueElPico({ "2026-11-09": 5, "2026-11-10": 5, "2026-11-11": 5 }, 5)).toBe("en 3 días");
  });
});
