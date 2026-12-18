import { describe, expect, it } from "vitest";

import {
  conFiltroTablero,
  conVistaPreviaTablero,
  leerFiltroTablero,
  leerVistaPreviaTablero,
} from "../../../../lib/navegacion/direccion";

describe("params de alcance del tablero", () => {
  it("vista=previa se pone, se lee y se quita sin tocar lo demás", () => {
    const con = conVistaPreviaTablero("?seccion=diseno&pestana=p1", true);
    expect(con).toBe("?seccion=diseno&pestana=p1&vista=previa");
    expect(leerVistaPreviaTablero(con)).toBe(true);
    expect(conVistaPreviaTablero(con, false)).toBe("?seccion=diseno&pestana=p1");
    expect(leerVistaPreviaTablero("?vista=otra")).toBe(false);
  });

  it("filtro: hasta dos pares, ida y vuelta, con códigos que llevan : y ,", () => {
    const filtro = [{ variable: "sexo", codigo: "2" }, { variable: "zona", codigo: "a:b,c" }];
    const search = conFiltroTablero("?seccion=diseno", filtro);
    expect(leerFiltroTablero(search)).toEqual(filtro);
    expect(conFiltroTablero(search, [])).toBe("?seccion=diseno");
  });

  it("lo que no se entiende no se adivina: par sin código, par repetido o tercera pregunta", () => {
    expect(leerFiltroTablero("?filtro=sexo:,edad")).toEqual([]);
    expect(leerFiltroTablero("?filtro=sexo:1,sexo:1,zona:3")).toEqual([
      { variable: "sexo", codigo: "1" },
      { variable: "zona", codigo: "3" },
    ]);
    expect(leerFiltroTablero("?filtro=a:1,b:2,c:3")).toHaveLength(2);
    expect(leerFiltroTablero("?filtro=%E0%A4%A:1")).toEqual([]);
  });

  it("varias opciones de una pregunta viajan como pares repetidos; el tope de dos cuenta preguntas", () => {
    const filtro = [
      { variable: "region", codigo: "aqp" },
      { variable: "region", codigo: "pun" },
      { variable: "sexo", codigo: "1" },
    ];
    const search = conFiltroTablero("", filtro);
    expect(leerFiltroTablero(search)).toEqual(filtro);
    expect(leerFiltroTablero("?filtro=region:aqp,region:pun,sexo:1,zona:3,region:cus")).toEqual([...filtro, { variable: "region", codigo: "cus" }]);
    expect(conFiltroTablero("", [...filtro, { variable: "zona", codigo: "3" }])).toBe(search);
  });
});
