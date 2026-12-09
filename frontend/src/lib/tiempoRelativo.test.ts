import { describe, expect, it } from "vitest";

import { fechaDelDia, haceCuanto } from "./tiempoRelativo";

const ahora = new Date(2026, 11, 9, 10, 0).getTime(); // mié 9 dic 2026, 10:00 local
const antes = (ms: number) => new Date(ahora - ms).toISOString();

describe("haceCuanto", () => {
  it("da una sola forma por tramo", () => {
    expect(haceCuanto(antes(20_000), ahora)).toBe("hace un momento");
    expect(haceCuanto(antes(12 * 60_000), ahora)).toBe("hace 12 min");
    expect(haceCuanto(antes((9 * 60 + 50) * 60_000), ahora)).toBe("hace 9 h");
    expect(haceCuanto(new Date(2026, 11, 8, 8, 0).toISOString(), ahora)).toBe("ayer");
    expect(haceCuanto(new Date(2026, 11, 6, 16, 53).toISOString(), ahora)).toBe("hace 3 días");
    expect(haceCuanto(new Date(2026, 6, 24, 9, 0).toISOString(), ahora)).toBe("24 jul");
    expect(haceCuanto(new Date(2025, 10, 2, 9, 0).toISOString(), ahora)).toBe("2 nov 2025");
  });

  it("deja vacío lo que no se puede leer", () => {
    expect(haceCuanto(null, ahora)).toBe("");
    expect(haceCuanto("no es fecha", ahora)).toBe("");
  });
});

describe("fechaDelDia", () => {
  it("escribe el día y el mes, y el año solo si no es el actual", () => {
    expect(fechaDelDia(new Date(2026, 11, 6, 15, 0).toISOString(), ahora)).toBe("6 dic");
    expect(fechaDelDia(new Date(2025, 8, 30, 15, 0).toISOString(), ahora)).toBe("30 set 2025");
    expect(fechaDelDia("no es fecha", ahora)).toBe("");
  });
});
