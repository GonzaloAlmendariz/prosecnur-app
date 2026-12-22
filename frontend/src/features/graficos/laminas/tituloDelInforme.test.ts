import { describe, expect, it } from "vitest";
import { mismoNombre } from "./BarraLaminas";

describe("nombre del informe en la cabecera", () => {
  it("es el mismo del estudio aunque cambien mayúsculas, espacios o el punto final", () => {
    expect(mismoNombre("Percepción  del servicio 2026", "PERCEPCIÓN DEL SERVICIO 2026.")).toBe(true);
  });

  it("es otro si el texto difiere o el estudio no tiene nombre", () => {
    expect(mismoNombre("Informe de docentes", "Percepción del servicio")).toBe(false);
    expect(mismoNombre("Informe de docentes", null)).toBe(false);
  });
});
