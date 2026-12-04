// Comparaciones de orden contra un texto: en XPath 1.0 convierten el texto en número y dan NaN (H1).
import { describe, expect, it } from "vitest";
import type { Nodo } from "../tipos";
import { ctxC, ctxR } from "./pruebas/contexto";
import { fallasDeUnidad, ordenContraTexto } from "./unidades";
import type { ContextoArmador } from "../tipos";

const resp: Nodo = { k: "resp" };
const num = (v: number): Nodo => ({ k: "num", v });
const txt = (v: string): Nodo => ({ k: "txt", v });
const largo: Nodo = { k: "largo", a: resp };

describe("ordenContraTexto", () => {
  const texto = ctxR("afiliacion");
  const numero = ctxR("nota");

  it("la respuesta de un texto contra una cifra en mayor, menor o está entre", () => {
    expect(ordenContraTexto({ k: "entre", a: resp, lo: num(1), hi: num(10) }, texto)).toBe(2);
    expect(ordenContraTexto({ k: "cmp", a: resp, op: ">=", b: num(1) }, texto)).toBe(1);
    expect(ordenContraTexto({ k: "y", items: [{ k: "cmp", a: resp, op: "<", b: num(3) }, null] }, texto)).toBe(1);
  });

  it("la respuesta de un texto en un orden falla aunque el otro lado siga vacío (las comparaciones nacen sin cifra)", () => {
    expect(ordenContraTexto({ k: "cmp", a: resp, op: ">", b: null }, texto)).toBe(1);
    expect(ordenContraTexto({ k: "entre", a: resp, lo: null, hi: null }, texto)).toBe(2);
    expect(ordenContraTexto({ k: "cmp", a: null, op: "<", b: txt("a") }, ctxC())).toBe(1);
    // En un número, la respuesta sola en un orden no falla.
    expect(ordenContraTexto({ k: "cmp", a: resp, op: ">", b: null }, numero)).toBe(0);
  });

  it("cuántos caracteres tiene la respuesta se compara sin problema", () => {
    expect(ordenContraTexto({ k: "entre", a: largo, lo: num(1), hi: num(10) }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "cmp", a: largo, op: ">", b: num(0) }, texto)).toBe(0);
  });

  it("un texto fijo en una comparación de orden, en cualquier tipo", () => {
    expect(ordenContraTexto({ k: "cmp", a: resp, op: ">", b: txt("a") }, numero)).toBe(1);
    expect(ordenContraTexto({ k: "entre", a: largo, lo: txt(""), hi: num(10) }, texto)).toBe(1);
    expect(ordenContraTexto({ k: "cmp", a: { k: "preg", id: "nota" }, op: "<=", b: txt("5") }, ctxC())).toBe(1);
  });

  it("la igualdad y los huecos vacíos no cuentan; un número contra una cifra tampoco", () => {
    expect(ordenContraTexto({ k: "cmp", a: resp, op: "=", b: txt("x") }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "cmp", a: resp, op: "!=", b: num(0) }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "entre", a: null, lo: null, hi: null }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "cmp", a: resp, op: undefined, b: null }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "entre", a: largo, lo: null, hi: null }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "entre", a: resp, lo: num(0), hi: num(10) }, numero)).toBe(0);
    expect(ordenContraTexto(null, texto)).toBe(0);
  });
});

describe("fallasDeUnidad: una hora solo con otra hora", () => {
  const base = ctxR("nota");
  const hora: ContextoArmador = {
    ...base,
    actual: { nombre: "hora_fin", enunciado: "Hora de fin", tipo: "time", repeticion: null },
    preguntas: [...base.preguntas, { nombre: "hora_ini", enunciado: "Hora de inicio", tipo: "time", repeticion: null }],
  };
  const ini: Nodo = { k: "preg", id: "hora_ini" };

  it("la respuesta contra otra pregunta de hora no falla, en orden o igualdad", () => {
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: ">", b: ini }, hora)).toEqual({ texto: 0, hora: 0 });
    expect(fallasDeUnidad({ k: "entre", a: resp, lo: ini, hi: ini }, hora)).toEqual({ texto: 0, hora: 0 });
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: "=", b: ini }, hora)).toEqual({ texto: 0, hora: 0 });
  });

  it("la igualdad no se revisa: vacía o contra una cifra, en una restricción, un cálculo o el cuando (hallazgo 2)", () => {
    const vacia = (op: Nodo["op"], a: Nodo = ini): Nodo => ({ k: "cmp", a, op, b: txt("") });
    for (const ctx of [hora, { ...hora, modo: "calculo" as const }]) {
      expect(fallasDeUnidad(vacia("="), ctx)).toEqual({ texto: 0, hora: 0 });
      expect(fallasDeUnidad(vacia("!="), ctx)).toEqual({ texto: 0, hora: 0 });
      expect(fallasDeUnidad({ k: "si", casos: [{ c: vacia("="), v: num(0) }], sino: num(1) }, ctx)).toEqual({ texto: 0, hora: 0 });
    }
    expect(fallasDeUnidad(vacia("=", resp), hora)).toEqual({ texto: 0, hora: 0 });
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: "=", b: num(8) }, hora)).toEqual({ texto: 0, hora: 0 });
  });

  it("una hora con el otro lado vacío todavía no falla: puede llegar otra hora", () => {
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: ">", b: null }, hora)).toEqual({ texto: 0, hora: 0 });
    expect(fallasDeUnidad({ k: "entre", a: null, lo: ini, hi: null }, hora)).toEqual({ texto: 0, hora: 0 });
  });

  it("una cifra o una pregunta que no es hora, sí", () => {
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: ">", b: num(8) }, hora)).toEqual({ texto: 0, hora: 1 });
    expect(fallasDeUnidad({ k: "entre", a: resp, lo: num(8), hi: ini }, hora)).toEqual({ texto: 0, hora: 1 });
    expect(fallasDeUnidad({ k: "cmp", a: resp, op: "<=", b: { k: "preg", id: "peso" } }, hora)).toEqual({ texto: 0, hora: 1 });
    // Fuera de una hora, una pregunta de hora contra una cifra también.
    expect(fallasDeUnidad({ k: "cmp", a: ini, op: "<", b: num(8) }, { ...hora, modo: "calculo" })).toEqual({ texto: 0, hora: 1 });
  });
});
