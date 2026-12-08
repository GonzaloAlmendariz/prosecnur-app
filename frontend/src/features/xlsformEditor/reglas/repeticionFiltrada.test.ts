// H2 y H5 (0.11.3): lo que escriben los bloques de repetición, y la forma relativa que se escribe a mano, se traducen.
import { describe, expect, test } from "vitest";
import type { LogicScope } from "../logic";
import type { BuilderNode, ChoiceItem } from "../types";
import { leerRegla } from "./leerRegla";
import { textoDePiezas, type ColumnaRegla } from "./piezas";
import { absolutizarRutas } from "./motor/rutas";

const items = (pares: [string, string][]): ChoiceItem[] => pares.map(([name, label], i) => ({ rowIndex: i, name, label }));

const scope: LogicScope = {
  variables: [
    { name: "nombre_m", label: "Nombre del miembro", baseType: "text", repeticion: "miembros" },
    { name: "edad_m", label: "Edad", baseType: "integer", repeticion: "miembros" },
    { name: "parentesco", label: "Parentesco", baseType: "select_one", listName: "par", repeticion: "miembros" },
    { name: "ingreso", label: "Ingreso", baseType: "decimal", repeticion: "miembros" },
    { name: "n_miembros", label: "Personas en el hogar", baseType: "integer" },
  ],
  catalogsByListName: new Map([["par", { listName: "par", items: items([["1", "Jefe de hogar"], ["2", "Cónyuge"]]) }]]),
  grupos: [{ name: "miembros", label: "Miembros del hogar", kind: "repeat" }],
};

const nodo = (name: string, base: string, listName = ""): BuilderNode =>
  ({ name, typeInfo: { raw: `${base} ${listName}`.trim(), base, listName } } as BuilderNode);
const parentesco = nodo("parentesco", "select_one", "par");
const calculo = nodo("calc", "calculate");

const leer = (columna: ColumnaRegla, raw: string, n: BuilderNode) => {
  const l = leerRegla(columna, raw, n, scope);
  return l.tecnica ? "TÉCNICA" : textoDePiezas(l.piezas);
};

describe("rutas relativas", () => {
  test("../../miembros[…] se lee como la ruta absoluta; el resto no cambia", () => {
    expect(absolutizarRutas("count(../../miembros[parentesco = '1']) <= 1")).toBe("count(/_relativa/miembros[parentesco = '1']) <= 1");
    expect(absolutizarRutas("${a} + 1")).toBe("${a} + 1");
    expect(absolutizarRutas("position(..)")).toBe("position(..)");
  });
});

describe("H2: un solo jefe de hogar", () => {
  const esperado = "Se acepta solo si como máximo 1 fila de Miembros del hogar cumple que Parentesco es Jefe de hogar";
  test("forma relativa sin llaves", () => {
    expect(leer("constraint", "count(../../miembros[parentesco = '1']) <= 1", parentesco)).toBe(esperado);
  });
  test("forma relativa con ${parentesco}", () => {
    expect(leer("constraint", "count(../../miembros[${parentesco} = '1']) <= 1", parentesco)).toBe(esperado);
  });
  test("la que escribe el bloque", () => {
    expect(leer("constraint", "count(/data/miembros[parentesco = '1']) <= 1", parentesco)).toBe(esperado);
  });
  test("ninguna y al menos una", () => {
    expect(leer("constraint", "count(/data/miembros[parentesco = '1']) = 0", parentesco)).toBe("Se acepta solo si ninguna fila de Miembros del hogar cumple que Parentesco es Jefe de hogar");
    expect(leer("relevant", "count(/data/miembros[edad_m < 18]) >= 1", calculo)).toBe("Al menos una fila de Miembros del hogar cumple que Edad es menor que 18");
    expect(leer("relevant", "count(/data/miembros[edad_m < 18]) > 2", calculo)).toBe("Más de 2 filas de Miembros del hogar cumplen que Edad es menor que 18");
  });
});

describe("H5: cálculos con los bloques de repetición", () => {
  test("en cuántas vueltas se cumple", () => {
    expect(leer("calculation", "count(/data/miembros[edad_m < 18])", calculo)).toBe("Cuántas filas de Miembros del hogar cumplen que Edad es menor que 18");
  });
  test("un dato de la vuelta que cumple", () => {
    expect(leer("calculation", "/data/miembros[parentesco = '1']/nombre_m", calculo)).toBe("Nombre del miembro de la fila de Miembros del hogar en la que Parentesco es Jefe de hogar");
  });
  test("la suma, el mayor y el menor en las vueltas que cumplen", () => {
    expect(leer("calculation", "sum(/data/miembros[edad_m >= 18]/ingreso)", calculo)).toBe("La suma de Ingreso en las filas de Miembros del hogar en las que Edad es 18 o más");
    expect(leer("calculation", "max(/data/Part1/miembros[edad_m >= 18]/ingreso)", calculo)).toBe("El mayor valor de Ingreso en las filas de Miembros del hogar en las que Edad es 18 o más");
  });
});

describe("selected() en una pregunta de una sola respuesta", () => {
  test("se lee 'es', no 'incluye'", () => {
    expect(leer("constraint", "count(/data/miembros[(selected(parentesco, '1'))]) <= 1", parentesco)).toBe("Se acepta solo si como máximo 1 fila de Miembros del hogar cumple que Parentesco es Jefe de hogar");
  });
});
