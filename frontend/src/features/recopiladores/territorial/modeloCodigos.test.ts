import { describe, expect, it } from "vitest";

import type { FilaDeCodigo, FormatosTerritoriales } from "../../../api/materialTerritorial";
import { cambioDeRotulos, conPropioNuevo, conUso, listaConY, proximoCodigoPropio, rotulosDeLaTabla, sinPropio } from "./modeloCodigos";

const fila = (codigo: string, rotulo: string, tipo: FilaDeCodigo["tipo"], se_usa = true): FilaDeCodigo => ({
  codigo, rotulo, tipo, se_usa, grupo: codigo === "8" ? "efectiva" : codigo === "99" ? "manzana" : "no_aplicada", editable: true,
});

const BASE: Pick<FormatosTerritoriales, "tabla" | "propios" | "en_uso" | "propio_min" | "propio_max"> = {
  tabla: [
    fila("1", "No quiso participar", "fijo"),
    fila("2", "Vivienda desocupada", "editable"),
    fila("3", "Vivienda inaccesible", "editable", false),
    fila("5", "No hay persona elegible", "editable"),
    fila("8", "Encuesta efectiva", "fijo"),
    fila("10", "Perro bravo", "propio"),
    fila("99", "Manzana no elegible", "editable", false),
  ],
  propios: [{ codigo: "10", rotulo: "Perro bravo" }],
  en_uso: { "2": true, "3": false, "5": true, "99": false },
  propio_min: 10,
  propio_max: 98,
};

describe("códigos de resultado: lo que va en el PUT", () => {
  it("Se usa manda los cuatro editables, con el cambio", () => {
    expect(conUso(BASE, "3", true)).toEqual({ "2": true, "3": true, "5": true, "99": false });
  });

  it("Agregar manda la lista entera de propios con el nuevo; apagar un propio lo quita", () => {
    expect(conPropioNuevo(BASE, { codigo: "11", rotulo: "Casa en obra" })).toEqual([{ codigo: "10", rotulo: "Perro bravo" }, { codigo: "11", rotulo: "Casa en obra" }]);
    expect(sinPropio(BASE, "10")).toEqual([]);
  });

  it("el próximo código propio sigue al mayor, desde el 10, y no pasa del 98", () => {
    expect(proximoCodigoPropio(BASE)).toBe("11");
    expect(proximoCodigoPropio({ ...BASE, tabla: BASE.tabla.filter((c) => c.tipo !== "propio"), propios: [] })).toBe("10");
    expect(proximoCodigoPropio({ ...BASE, propios: [{ codigo: "98", rotulo: "x" }] })).toBe("11");
    const llenos = Array.from({ length: 89 }, (_, i) => ({ codigo: String(10 + i), rotulo: "x" }));
    expect(proximoCodigoPropio({ ...BASE, propios: llenos })).toBeNull();
  });

  it("los rótulos del núcleo van en rotulos y el de un propio en la lista de propios", () => {
    const borrador = { ...rotulosDeLaTabla(BASE.tabla), "2": "Casa vacía", "10": "Perro suelto" };
    expect(cambioDeRotulos(BASE, borrador)).toEqual({
      cuerpo: { rotulos: { "2": "Casa vacía" }, propios: [{ codigo: "10", rotulo: "Perro suelto" }] },
      vacio: false,
    });
  });

  it("sin cambios no hay cuerpo; un código en uso sin resultado no se guarda", () => {
    expect(cambioDeRotulos(BASE, rotulosDeLaTabla(BASE.tabla))).toBeNull();
    expect(cambioDeRotulos(BASE, { ...rotulosDeLaTabla(BASE.tabla), "2": "  " })?.vacio).toBe(true);
  });

  it("une con y", () => {
    expect(listaConY(["1", "4", "6", "7", "8"])).toBe("1, 4, 6, 7 y 8");
    expect(listaConY(["8"])).toBe("8");
  });
});
