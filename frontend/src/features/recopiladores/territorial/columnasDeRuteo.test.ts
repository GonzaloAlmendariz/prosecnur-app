import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { MaquetaDeRuteo, columnasDeRegistro, columnasDeRuteo } from "./MaquetaDeHoja";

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

  it("sin extras declarados, la maqueta del ruteo no trae SUP., igual que el PDF", () => {
    const unidad: UnidadTerritorial = {
      unit_id: "150117032000320", label: "UMP 71", role: "titular", titular_id: null, distrito: "LOS OLIVOS", ubigeo: "150117",
      zona: "03200", manzana: "0320", rango_inicio: 561, rango_fin: 568, viviendas: 0,
    };
    const html = renderToStaticMarkup(createElement(MaquetaDeRuteo, { unidad, caras: 2 }));
    expect(html).toContain("Resultado");
    expect(html).not.toContain("SUP.");
  });
});
