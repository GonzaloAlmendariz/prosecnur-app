import { describe, expect, it } from "vitest";

import { franjaDe, franjasElegibles, horaDeLaAgenda, momentoDeLaFranja, momentoDeLaObservacion, momentoDeLasColumnas } from "./momentoDeRellamada";

// Lunes 16 de noviembre de 2026.
const LUNES = "2026-11-16";
const a = (dia: number, hora: number) => new Date(2026, 10, dia, hora);

describe("momento de la rellamada en la observación", () => {
  it.each([
    ["Pidió que lo llamen después de las 6 p. m.", null, 18],
    ["Está en el trabajo, llamar el sábado", "2026-11-21", null],
    ["Pidió que lo llamen la próxima semana", "2026-11-23", null],
    ["Contestó la pareja; llamar en la noche", null, 18],
    ["Llamar mañana a las 10", "2026-11-17", 10],
    ["llamar mañana por la mañana", "2026-11-17", 8],
    ["Volver a llamar el 20/11 a las 3", "2026-11-20", 15],
    ["Contactar el 2 de diciembre", "2026-12-02", null],
    ["Llamar el lunes 17:30", "2026-11-23", null],
    ["Apagado en la mañana, llamar el jueves", "2026-11-19", null],
    ["llamar después de las 7,30pm / no contesta", null, 19],
    ["llamar a las 9.30 a. m.", null, 9],
    ["llamar hoy en la tarde", "2026-11-16", 12],
  ])("%s", (texto, fecha, hora) => {
    expect(momentoDeLaObservacion(texto, LUNES)).toEqual({ fecha, hora });
  });

  it.each([
    "Teléfono apagado en la mañana y en la tarde", "Timbra y no contesta", "Buzón de voz", "No volver a llamar en la noche",
    "Pidió que no lo llamen en la noche", "Llamar después", "Contestó un familiar; el usuario está de viaje", "",
  ])("sin momento: %s", (texto) => {
    expect(momentoDeLaObservacion(texto, LUNES)).toBeNull();
  });

  it("lee las dos columnas de la hoja en las formas en que se escriben", () => {
    expect(momentoDeLasColumnas("2026-11-20", "18:30")).toEqual({ fecha: "2026-11-20", hora: 18 });
    expect(momentoDeLasColumnas(null, "6 p. m.")).toEqual({ fecha: null, hora: 18 });
    expect(momentoDeLasColumnas(null, "18:30:00")).toEqual({ fecha: null, hora: 18 });
    expect(momentoDeLasColumnas("2026-11-20", "cuando pueda")).toEqual({ fecha: "2026-11-20", hora: null });
    expect(momentoDeLasColumnas(null, "")).toBeNull();
  });
});

describe("franja", () => {
  it("lo que ya llegó es ahora, y la hora vale para cualquier día", () => {
    const noche = { fecha: null, hora: 18 };
    expect(franjaDe(noche, a(17, 10))).toBe("noche");
    expect(franjaDe(noche, a(17, 19))).toBe("ahora");
    const sabado = { fecha: "2026-11-21", hora: null };
    expect(franjaDe(sabado, a(18, 10))).toBe("sabado");
    expect(franjaDe(sabado, a(21, 9))).toBe("ahora");
    expect(franjaDe(sabado, a(24, 9))).toBe("ahora");
    expect(franjaDe({ fecha: "2026-11-23", hora: null }, a(18, 9))).toBe("proxima");
    expect(franjaDe({ fecha: "2026-11-19", hora: 10 }, a(18, 9))).toBe("semana");
    expect(franjaDe({ fecha: "2026-11-18", hora: 15 }, a(18, 9))).toBe("hoy");
    expect(franjaDe(null, a(18, 9))).toBe("sin");
  });

  it("una franja elegida a mano cae en ella misma, y la que ya pasó no se ofrece", () => {
    const manana = a(18, 10);
    for (const f of franjasElegibles(manana)) if (f !== "sin") expect(franjaDe(momentoDeLaFranja(f, manana), manana)).toBe(f);
    expect(franjasElegibles(a(18, 20))).not.toContain("noche");
    // El viernes, mañana ya es sábado.
    expect(franjasElegibles(a(20, 10))).not.toContain("semana");
  });

  it("con un proyecto abierto semanas después, la agenda se arma a la hora del corte", () => {
    expect(horaDeLaAgenda("2026-11-16T15:00:00Z", new Date("2026-12-24T10:00:00Z")).toISOString()).toBe("2026-11-16T15:00:00.000Z");
    expect(horaDeLaAgenda("2026-11-16T15:00:00Z", new Date("2026-11-17T10:00:00Z")).toISOString()).toBe("2026-11-17T10:00:00.000Z");
  });
});
