// Mata: "Armar a mano" o "+ Agregar regla" escribiendo `. = ''`, una restricción vigente que rechaza toda respuesta.
import { describe, expect, it } from "vitest";
import { faltaValor } from "./borradorRegla";

describe("regla sin valor", () => {
  it("una comparación con la respuesta y un valor vacío es borrador", () => {
    expect(faltaValor(". = ''")).toBe(true);
    expect(faltaValor(". >= 18 and . = ''")).toBe(true);
  });
  it("una regla completa se escribe", () => {
    expect(faltaValor(". >= 18 and . <= 65")).toBe(false);
    expect(faltaValor("regex(., '^[0-9]{8}$')")).toBe(false);
    expect(faltaValor("")).toBe(false);
  });
});
