import { describe, expect, it } from "vitest";

import { diaDeLaSemana, fechaConAnio, fechaConHora, fechaCompleta, fechaCorta, fechaDia, fechaLarga, fechaYHora, enLima, leerFecha, rangoDeFechas } from "./formatoFecha";

const HOY = new Date(2026, 11, 9);

describe("formatoFecha", () => {
  it("escribe la fecha siempre igual: día, mes corto y, si cambia, el año", () => {
    expect(fechaCorta("2026-12-10", HOY)).toBe("10 dic");
    expect(fechaCorta("2027-01-02", HOY)).toBe("2 ene 2027");
    expect(fechaCorta("2026-09-02", HOY)).toBe("2 set");
    expect(fechaDia("2026-12-10", HOY)).toBe("jue 10 dic");
    expect(fechaLarga("2026-10-30", HOY)).toBe("viernes 30 de octubre");
    expect(fechaLarga("2027-01-01", HOY)).toBe("viernes 1 de enero de 2027");
    expect(fechaConAnio("2026-11-15")).toBe("15 nov 2026");
    expect(diaDeLaSemana("2026-12-06")).toBe("dom");
  });

  it("la hora va en 24 h, con la del equipo", () => {
    expect(fechaConHora("2026-12-06T16:53", HOY)).toBe("dom 6 dic, 16:53");
    expect(fechaConHora(new Date(2026, 11, 6, 9, 5), HOY)).toBe("dom 6 dic, 09:05");
  });

  it("un corte lleva la hora sin el día de la semana, y su forma completa siempre el año", () => {
    expect(fechaYHora("2026-11-16 18:10", HOY)).toBe("16 nov, 18:10");
    expect(fechaYHora("2025-11-16 18:10", HOY)).toBe("16 nov 2025, 18:10");
    expect(fechaYHora("2026-11-16", HOY)).toBe("16 nov");
    expect(fechaCompleta("2026-11-16 18:10")).toBe("16 de noviembre de 2026, 18:10");
    expect(fechaCompleta("2026-11-16")).toBe("16 de noviembre de 2026");
  });

  it("un corte se lee en hora de Lima, sin importar la del equipo", () => {
    expect(fechaYHora(enLima("2026-11-16T23:10:00Z"), HOY)).toBe("16 nov, 18:10");
    expect(fechaYHora(enLima("2026-11-17T03:10:00+0000"), HOY)).toBe("16 nov, 22:10");
    expect(fechaYHora(enLima("2026-11-16 18:10"), HOY)).toBe("16 nov, 18:10");
    expect(enLima("sin fecha")).toBeNull();
  });

  it("una fecha ya escrita no se vuelve a leer: saldría de 2001 o con el mes por el día", () => {
    expect(leerFecha("16 nov, 18:10")).toBeNull();
    expect(leerFecha("10/11/2026")).toBeNull();
  });

  it("un rango junta el mes cuando es el mismo", () => {
    expect(rangoDeFechas("2026-12-06", "2026-12-08", HOY)).toBe("6 al 8 dic");
    expect(rangoDeFechas("2026-11-28", "2026-12-03", HOY)).toBe("28 nov al 3 dic");
    expect(rangoDeFechas("2026-12-06", "2026-12-06", HOY)).toBe("6 dic");
  });

  it("lo que no se puede leer queda vacío", () => {
    expect(fechaCorta("2026-02-30", HOY)).toBe("");
    expect(fechaDia(undefined, HOY)).toBe("");
    expect(fechaConHora("x", HOY)).toBe("");
    expect(leerFecha("30/10/2026")).toBeNull();
  });
});
