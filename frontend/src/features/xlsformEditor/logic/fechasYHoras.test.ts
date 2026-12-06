// Fechas y horas en Probar: en una operación numérica una fecha cuenta como días desde 1970-01-01 y una hora como
// fracción del día, como en ODK; "hoy" es la fecha del calendario local, no la de UTC.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { evaluarCalculo } from "./probarCalculo";
import { evaluarRestriccion } from "./probarRestriccion";

const D = "$";

describe("fechas y horas en Probar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 6 de diciembre de 2026 a las 8 p. m. en Lima (UTC-5), ya 7 de diciembre en UTC.
    vi.setSystemTime(new Date("2026-12-07T01:00:00Z"));
    vi.stubEnv("TZ", "America/Lima");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  test("hoy es la fecha del calendario local", () => {
    expect(evaluarCalculo("today()", {})).toEqual({ estado: "ok", valor: "2026-12-06" });
  });

  test("restar días a hoy acepta una fecha dentro del plazo y rechaza una anterior", () => {
    expect(evaluarRestriccion(". >= today() - 396", "2026-06-01")).toBe("acepta");
    expect(evaluarRestriccion(". >= today() - 396", "2024-01-01")).toBe("rechaza");
  });

  test("la edad desde la fecha de nacimiento se calcula", () => {
    const r = evaluarCalculo(`int((today() - date(${D}{nac})) div 365.25)`, { nac: "1990-05-01" });
    expect(r).toEqual({ estado: "ok", valor: "36" });
  });

  test("la hora de fin después de la de inicio se acepta y la anterior se rechaza", () => {
    expect(evaluarCalculo(`if(${D}{fin} > ${D}{inicio}, 'si', 'no')`, { inicio: "09:15", fin: "13:30" })).toEqual({ estado: "ok", valor: "si" });
    expect(evaluarCalculo(`if(${D}{fin} > ${D}{inicio}, 'si', 'no')`, { inicio: "13:30", fin: "09:15" })).toEqual({ estado: "ok", valor: "no" });
  });
});
