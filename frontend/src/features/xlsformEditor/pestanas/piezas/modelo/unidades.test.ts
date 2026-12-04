// Comparaciones de orden contra un texto: en XPath 1.0 convierten el texto en número y dan NaN (H1).
import { describe, expect, it } from "vitest";
import type { Nodo } from "../tipos";
import { ctxC, ctxR } from "./pruebas/contexto";
import { ordenContraTexto } from "./unidades";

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
    expect(ordenContraTexto({ k: "entre", a: resp, lo: null, hi: null }, texto)).toBe(0);
    expect(ordenContraTexto({ k: "entre", a: resp, lo: num(0), hi: num(10) }, numero)).toBe(0);
    expect(ordenContraTexto(null, texto)).toBe(0);
  });
});
