/** Qué tipo conviene a una pregunta por su número de opciones, y la frase que lo dice. */
import { describe, expect, it } from "vitest";

import type { PerfilDePregunta } from "./compatibles";
import { convenienciaDeTipo } from "./convenienciaDeTipo";

const perfil = (tipo: PerfilDePregunta["tipo"], extra: Partial<PerfilDePregunta> = {}): PerfilDePregunta => ({ tipo, preguntas: 1, esTerritorial: false, conTerritorio: true, ...extra });

describe("conveniencia de tipo", () => {
  it("con 2 opciones conviene una dona o una cifra, no dos barras", () => {
    expect(convenienciaDeTipo(perfil("unica"), 2)).toEqual({ tipos: ["dona", "cifra"], razon: "Con 2 opciones se lee mejor en dona o en cifra." });
  });

  it("de 3 a 8 opciones no hay nada que decir: valen las barras de partida", () => {
    for (const n of [3, 5, 8]) expect(convenienciaDeTipo(perfil("unica"), n)).toBeNull();
  });

  it("con muchas opciones conviene el ranking, y la frase dice cuántas son", () => {
    expect(convenienciaDeTipo(perfil("unica"), 14)).toEqual({ tipos: ["ranking"], razon: "Con 14 opciones, el ranking muestra las primeras." });
  });

  it("la pregunta territorial conviene en el mapa, tenga las opciones que tenga", () => {
    expect(convenienciaDeTipo(perfil("unica", { esTerritorial: true }), 25)).toEqual({ tipos: ["mapa_cobertura"], razon: "Es la pregunta territorial: se puede ver en el mapa." });
  });

  it("sin saber cuántas opciones hay, con varias preguntas o con otra clase de pregunta, nada", () => {
    expect(convenienciaDeTipo(perfil("unica"), null)).toBeNull();
    expect(convenienciaDeTipo(perfil("unica", { preguntas: 3 }), 2)).toBeNull();
    expect(convenienciaDeTipo(perfil("escala"), 2)).toBeNull();
    expect(convenienciaDeTipo(perfil("multiple"), 14)).toBeNull();
    expect(convenienciaDeTipo(perfil("numerica"), null)).toBeNull();
  });
});
