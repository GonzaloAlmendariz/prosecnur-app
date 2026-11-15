import { describe, expect, it } from "vitest";
import { condicionComun } from "./condicionComun";

const C = "Si consent es Sí";

describe("condicionComun (C-15)", () => {
  it("dice una vez la condición que comparten todas las secciones", () => {
    expect(condicionComun([C, C, C])).toEqual({ texto: "Las 3 secciones aparecen si consent es Sí", condicion: C });
  });

  it("con mayoría la dice con su cuenta; la que difiere conserva su línea", () => {
    expect(condicionComun([C, C, C, C, C, C, "Siempre"])).toEqual({ texto: "6 de 7 secciones aparecen si consent es Sí", condicion: C });
  });

  it("sin mayoría, sin condición o con una sola sección, cada fila dice la suya", () => {
    expect(condicionComun([C, "Siempre"])).toBeNull();
    expect(condicionComun([C, C, "Si edad es 18", "Siempre"])).toBeNull();
    expect(condicionComun(["Siempre", "Siempre"])).toBeNull();
    expect(condicionComun(["Se repite según hogar_n", "Se repite según hogar_n"])).toBeNull();
    expect(condicionComun([C])).toBeNull();
    expect(condicionComun([])).toBeNull();
  });
});
