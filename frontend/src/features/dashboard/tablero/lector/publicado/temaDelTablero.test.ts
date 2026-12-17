import { describe, expect, it } from "vitest";
import { atributosDeTema, conModoDeTema, modoDelTema } from "./temaDelTablero";

describe("tema del tablero", () => {
  it("lee el modo, cambia solo el modo y da el atributo de la superficie", () => {
    expect(modoDelTema({})).toBe("claro");
    expect(modoDelTema({ modo: "raro" })).toBe("claro");
    const t = conModoDeTema({ modo: "claro", radio: 12 }, "oscuro");
    expect(t).toEqual({ modo: "oscuro", radio: 12 });
    expect(atributosDeTema(t)).toEqual({ "data-tb-tema": "oscuro" });
  });
});

describe("formato y paleta del tablero", () => {
  it("pone el atributo solo con un id de texto", () => {
    expect(atributosDeTema({ modo: "oscuro", formato: "informe", paleta: "sobria" })).toEqual({
      "data-tb-tema": "oscuro",
      "data-tb-formato": "informe",
      "data-tb-paleta": "sobria",
    });
    expect(atributosDeTema({ formato: "", paleta: 3 })).toEqual({ "data-tb-tema": "claro" });
  });
});
