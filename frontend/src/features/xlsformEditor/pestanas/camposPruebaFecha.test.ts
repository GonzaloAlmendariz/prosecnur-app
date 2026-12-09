import { describe, expect, test } from "vitest";
import { tipoDeCampoFecha } from "./CamposPrueba";

describe("tipoDeCampoFecha (auditoría estética F11)", () => {
  test("fecha y hora en forma local van al campo de fecha del sistema", () => {
    expect(tipoDeCampoFecha("start", "2026-12-09T01:47:28")).toBe("datetime-local");
    expect(tipoDeCampoFecha("end", "")).toBe("datetime-local");
    expect(tipoDeCampoFecha("date", "2026-12-09")).toBe("date");
    expect(tipoDeCampoFecha("today", "2026-12-09")).toBe("date");
    expect(tipoDeCampoFecha("time", "10:05")).toBe("time");
  });

  test("un valor en otra forma, o un tipo que no es fecha, sigue en texto", () => {
    expect(tipoDeCampoFecha("start", "2026-12-09T01:47:28Z")).toBeNull();
    expect(tipoDeCampoFecha("date", "ayer")).toBeNull();
    expect(tipoDeCampoFecha("integer", "3")).toBeNull();
  });
});
