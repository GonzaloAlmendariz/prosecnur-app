import { describe, expect, it } from "vitest";

import { columnasParejas, filtrarGrupos } from "./TableroDeEntrega";

describe("columnasParejas", () => {
  it("reparte en filas parejas, hasta 4 por fila", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(columnasParejas)).toEqual([1, 2, 3, 4, 3, 3, 4, 4, 3]);
    expect(columnasParejas(0)).toBe(1);
  });
});

describe("filtrarGrupos (reparto con muchos distritos)", () => {
  const grupos = [{ distrito: "SAN JUAN DE LURIGANCHO" }, { distrito: "CALLERÍA" }, { distrito: "Sin sede o zona declarada" }];
  it("busca sin distinguir tildes ni mayúsculas, sobre el nombre que se lee", () => {
    expect(filtrarGrupos(grupos, "calleria").map((d) => d.distrito)).toEqual(["CALLERÍA"]);
    expect(filtrarGrupos(grupos, "  Juan ").map((d) => d.distrito)).toEqual(["SAN JUAN DE LURIGANCHO"]);
    expect(filtrarGrupos(grupos, "sede").map((d) => d.distrito)).toEqual(["Sin sede o zona declarada"]);
  });
  it("sin búsqueda devuelve todos, en su orden", () => {
    expect(filtrarGrupos(grupos, " ")).toHaveLength(3);
  });
});
