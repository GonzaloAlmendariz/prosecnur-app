import { describe, expect, it } from "vitest";

import { columnasDeRuteo } from "./MaquetaDeHoja";

describe("columnas de la hoja de ruteo en la maqueta", () => {
  it("siguen el orden del PDF y sólo traen las opcionales activas", () => {
    expect(columnasDeRuteo([])).toEqual(["N°", "Dirección", "N.º", "Resultado", "Nombre", "Edad", "Sexo"]);
    expect(columnasDeRuteo(["supervision", "manzana", "cuestionario"], "Cursa estudios sup."))
      .toEqual(["N°", "Mz.", "Dirección", "N.º", "Resultado", "Nombre", "Edad", "Sexo", "Cursa estudios sup.", "N.º de encuesta", "SUP."]);
  });
});
