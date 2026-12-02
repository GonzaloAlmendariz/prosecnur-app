import { describe, expect, it } from "vitest";
import { escribirRango, leerRango, mensajeRango, problemaRango } from "./rangoModelo";

describe("rango de valores en un paso (2026-12-02)", () => {
  it("escribe desde y hasta y conserva lo demás", () => {
    expect(escribirRango("", { desde: 18, hasta: 99 })).toBe(". >= 18 and . <= 99");
    expect(escribirRango(". != 50 and . >= 10", { desde: 18, hasta: 99 })).toBe(". != 50 and . >= 18 and . <= 99");
    expect(escribirRango("", { desde: 0, hasta: null })).toBe(". >= 0");
  });
  it("lee el rango que ya está, también escrito al revés", () => {
    expect(leerRango(". >= 18 and . <= 99").rango).toEqual({ desde: 18, hasta: 99 });
    expect(leerRango("18 <= . and . <= 99 and . != 50")).toEqual({ rango: { desde: 18, hasta: 99 }, resto: [". != 50"] });
  });
  it("valida y redacta el mensaje", () => {
    expect(problemaRango({ desde: 99, hasta: 18 })).toMatch(/menor o igual/);
    expect(problemaRango({ desde: null, hasta: null })).toMatch(/Falta/);
    expect(mensajeRango({ desde: 18, hasta: 99 })).toBe("El valor debe estar entre 18 y 99.");
  });
});
