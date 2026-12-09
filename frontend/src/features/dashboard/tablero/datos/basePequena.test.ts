import { describe, expect, it } from "vitest";
import { tarjetasDeBasePequena } from "./basePequena";
import type { FiltroConBasePequena } from "./modeloDatos";

const f = (variable: string, enLaBarra: boolean, ...categorias: [string, string, number][]): FiltroConBasePequena => ({
  variable, pregunta: variable.toUpperCase(), enLaBarra, mayor: 100, categorias: categorias.map(([codigo, etiqueta, n]) => ({ codigo, etiqueta, n })),
});

describe("tarjetas de base pequeña", () => {
  it("junta en una tarjeta la categoría que se repite en tres preguntas o más", () => {
    const t = tarjetasDeBasePequena([
      f("sexo", true, ["3", "Prefiero no responder", 16]),
      f("p1", false, ["99", "SIN INF", 14]),
      f("p2", false, ["99", "SIN INF", 25], ["1", "Nunca", 4]),
      f("p3", false, ["99", "SIN INF", 19]),
    ]);
    expect(t.map((x) => `${x.tipo}:${x.titulo}`)).toEqual(["pregunta:SEXO", "pregunta:P2", "categoria:SIN INF"]);
    const sinInf = t[2];
    expect(sinInf.filas.map((x) => `${x.nombre} ${x.n}`)).toEqual(["P1 14", "P2 25", "P3 19"]);
    // P2 conserva su categoría propia y deja la repetida en la tarjeta de la categoría.
    expect(t[1].filas.map((x) => x.nombre)).toEqual(["Nunca"]);
  });
  it("con dos repeticiones cada pregunta sigue en su tarjeta", () => {
    const t = tarjetasDeBasePequena([f("p1", false, ["99", "SIN INF", 14]), f("p2", false, ["99", "SIN INF", 25])]);
    expect(t.map((x) => x.tipo)).toEqual(["pregunta", "pregunta"]);
  });
});
