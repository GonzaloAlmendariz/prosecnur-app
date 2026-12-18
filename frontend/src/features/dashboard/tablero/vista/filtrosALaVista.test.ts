import { describe, expect, it } from "vitest";
import type { FiltroDeLaBarra } from "./BarraFiltros";
import { filtrosALaVista } from "./filtrosALaVista";

const nivel: FiltroDeLaBarra = {
  variable: "nivel",
  rotulo: "Nivel curricular",
  categorias: [
    { codigo: "6", etiqueta: "Nivel 6" },
    { codigo: "9", etiqueta: "Nivel 9" },
  ],
};

describe("filtrosALaVista", () => {
  it("nombra la opción elegida y, si no está declarada, su código", () => {
    const rotulos = new Map([["nivel", { corto: "Nivel curricular" }]]);
    expect(filtrosALaVista([nivel], [{ variable: "nivel", codigo: "9" }, { variable: "otra", codigo: "x" }], rotulos)).toEqual([
      { variable: "nivel", rotulo: "Nivel curricular", valor: "Nivel 9" },
      { variable: "otra", rotulo: "otra", valor: "x" },
    ]);
  });
});
