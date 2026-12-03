import { describe, expect, it } from "vitest";
import { PLANTILLA_ACNUR, PLANTILLA_PULSO } from "../../formato/modeloFormato";
import { estructuraDelFormato } from "./estructuraDelFormato";

// H5 de la re-QA del formato (2026-12-03): con ACNUR, la portada recién creada salía como la maqueta genérica.
describe("estructuraDelFormato", () => {
  it("con un formato de cliente, la portada y el separador los dibuja su formato", () => {
    expect(estructuraDelFormato("p_slide_portada", { plantilla: PLANTILLA_ACNUR })).toBe("portada");
    expect(estructuraDelFormato("p_slide_seccion", { plantilla: PLANTILLA_ACNUR })).toBe("seccion");
    expect(estructuraDelFormato("p_slide_indice", { plantilla: PLANTILLA_ACNUR })).toBeNull();
  });
  it("con Pulso queda la composición de siempre, con sus variantes", () => {
    expect(estructuraDelFormato("p_slide_portada", { plantilla: PLANTILLA_PULSO })).toBeNull();
  });
});
