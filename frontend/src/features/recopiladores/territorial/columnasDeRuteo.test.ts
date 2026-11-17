import { describe, expect, it } from "vitest";

import { columnasDeRegistro, columnasDeRuteo } from "./MaquetaDeHoja";

describe("columnas de la hoja de ruteo en la maqueta", () => {
  it("siguen el orden del PDF y sólo traen las opcionales activas", () => {
    expect(columnasDeRuteo([])).toEqual(["N°", "Dirección", "N.º", "Resultado", "Nombre", "Edad", "Sexo"]);
    expect(columnasDeRuteo(["supervision", "manzana", "cuestionario"], "Cursa estudios sup."))
      .toEqual(["N°", "Mz.", "Dirección", "N.º", "Resultado", "Nombre", "Edad", "Sexo", "Cursa estudios sup.", "N.º de encuesta", "SUP."]);
  });

  it("el registro de consolidados sigue el orden del PDF con sus opcionales", () => {
    expect(columnasDeRegistro([])).toEqual(["Cuestionario", "Nombre", "Edad", "Sexo", "Dirección", "Teléfono", "Hora de inicio"]);
    expect(columnasDeRegistro(["hora_final", "nse", "manzana"], "Cursa estudios sup."))
      .toEqual(["Cuestionario", "Mz.", "Nombre", "Edad", "Sexo", "Cursa estudios sup.", "NSE", "Dirección", "Teléfono", "Hora de inicio", "Hora final"]);
  });
});
