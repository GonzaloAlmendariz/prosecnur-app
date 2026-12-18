import { describe, expect, it } from "vitest";

import { ESTILOS_RECORRIDO } from "../modelo/tipos";
import { estilosPorTono, fichaDeEstilo } from "./fichasDeFormato";

describe("fichas de la galería de formatos", () => {
  it("cada estilo del modelo tiene su línea de uso", () => {
    for (const e of ESTILOS_RECORRIDO) expect(fichaDeEstilo(e).uso, e).not.toBe("");
  });

  it("agrupa claros y oscuros conservando el orden del modelo", () => {
    expect(estilosPorTono(["editorial", "sala", "acento"])).toEqual([
      { tono: "claro", estilos: ["editorial", "acento"] },
      { tono: "oscuro", estilos: ["sala"] },
    ]);
  });

  it("un estilo sin ficha aparece entre los claros, sin línea", () => {
    expect(fichaDeEstilo("nuevo")).toEqual({ uso: "", tono: "claro" });
    expect(estilosPorTono(["nuevo"])).toEqual([{ tono: "claro", estilos: ["nuevo"] }]);
  });
});
