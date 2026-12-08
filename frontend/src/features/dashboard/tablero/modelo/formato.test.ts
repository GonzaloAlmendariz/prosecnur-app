import { describe, expect, it } from "vitest";
import {
  ESPACIO_PORCENTAJE as E,
  anchoDeDibujo,
  formatoCasos,
  formatoConteoYPorcentaje,
  formatoDecimal,
  formatoEntero,
  formatoPorcentaje,
  plural,
} from "./formato";

describe("formato es-PE de las cifras del tablero", () => {
  it("coma de millares y punto decimal (no la convención es-ES)", () => {
    expect(formatoEntero(1283)).toBe("1,283");
    expect(formatoEntero(17124.4)).toBe("17,124");
    expect(formatoDecimal(1234.5, 2)).toBe("1,234.50");
    expect(formatoDecimal(34.456, 1)).toBe("34.5");
  });

  it("el porcentaje sale de una proporción de 0 a 1, con decimales fijos y espacio duro", () => {
    expect(formatoPorcentaje(0.436477)).toBe(`43.6${E}%`);
    expect(formatoPorcentaje(0.1)).toBe(`10.0${E}%`);
    expect(formatoPorcentaje(1)).toBe(`100.0${E}%`);
    expect(formatoPorcentaje(0.5, 0)).toBe(`50${E}%`);
  });

  it("un porcentaje mayor que cero que se escribiría en cero dice su tope, como el PPT: < 0.1 %", () => {
    expect(formatoPorcentaje(0.0004)).toBe(`<${E}0.1${E}%`);
    expect(formatoPorcentaje(0.00049)).toBe(`<${E}0.1${E}%`);
    expect(formatoPorcentaje(0.0005)).toBe(`0.1${E}%`);
    expect(formatoPorcentaje(0.004, 0)).toBe(`<${E}1${E}%`);
    expect(formatoPorcentaje(0.00004, 2)).toBe(`<${E}0.01${E}%`);
    // El cero de verdad sigue en cero.
    expect(formatoPorcentaje(0)).toBe(`0.0${E}%`);
    expect(formatoConteoYPorcentaje(1, 0.0002)).toBe(`1 (<${E}0.1${E}%)`);
  });

  it("conteo y porcentaje juntos: 421 (52.6 %)", () => {
    expect(formatoConteoYPorcentaje(421, 0.526)).toBe(`421 (52.6${E}%)`);
    expect(formatoConteoYPorcentaje(1500, 0.5)).toBe(`1,500 (50.0${E}%)`);
    expect(formatoConteoYPorcentaje(13, null)).toBe("13");
  });

  it("concordancia con el número", () => {
    expect(formatoCasos(1)).toBe("1 caso");
    expect(formatoCasos(0)).toBe("0 casos");
    expect(formatoCasos(1283)).toBe("1,283 casos");
    expect(plural(2, "aula")).toBe("aulas");
    expect(plural(1, "opción", "opciones")).toBe("opción");
  });

  it("sin dato no se escribe un cero", () => {
    expect(formatoEntero(null)).toBe("");
    expect(formatoPorcentaje(undefined)).toBe("");
    expect(formatoCasos(Number.NaN)).toBe("");
    expect(formatoConteoYPorcentaje(null, 0.3)).toBe("");
  });

  it("el ancho de dibujo es geometría acotada, no una cifra", () => {
    expect(anchoDeDibujo(0.3, 0.6)).toBe(50);
    expect(anchoDeDibujo(0.9, 0.6)).toBe(100);
    expect(anchoDeDibujo(null, 0.6)).toBe(0);
    expect(anchoDeDibujo(0.2, 0)).toBe(0);
  });
});
