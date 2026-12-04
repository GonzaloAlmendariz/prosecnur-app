// Operaciones del lienzo con el modelo real: no se arma una comparación de orden contra un texto (H1).
import { describe, expect, it } from "vitest";
import { modelo } from "../modelo";
import { ctxR } from "../modelo/pruebas/contexto";
import type { Nodo } from "../tipos";
import { AVISO_ORDEN_TEXTO, colocarPieza } from "./operaciones";

const texto = ctxR("afiliacion");
const resp: Nodo = { k: "resp" };
const num = (v: number): Nodo => ({ k: "num", v });

describe("colocarPieza y las comparaciones de orden contra un texto", () => {
  const base = { modo: "restriccion" as const, exigir: false, ctx: texto };

  it("soltar está entre en un texto deja cuántos caracteres tiene como sujeto y se coloca", () => {
    const r = colocarPieza(modelo, { ...base, raices: {}, sel: null, pieza: modelo.crear("entre", texto) });
    expect(r.ok).toBe(true);
    if (r.ok) expect(modelo.aXlsform(r.raices.regla ?? null, texto).texto).toBe("string-length(.) >= 1 and string-length(.) <= 10");
  });

  it("no deja poner la respuesta de un texto contra una cifra", () => {
    const raices = { regla: { k: "entre", a: null, lo: num(1), hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) });
    expect(r).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO });
    // Reemplazar cuántos caracteres tiene por la respuesta tampoco.
    const conLargo = { regla: modelo.crear("cmp", texto) };
    const r2 = colocarPieza(modelo, { ...base, raices: conLargo, sel: ["regla", "a"], pieza: resp });
    expect(r2).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO });
  });

  it("no deja poner un texto fijo en un extremo de está entre", () => {
    const raices = { regla: { k: "entre", a: { k: "largo", a: resp }, lo: null, hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: ["regla", "lo"], pieza: modelo.crear("txt", texto) });
    expect(r).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO });
    // Una cifra sí.
    expect(colocarPieza(modelo, { ...base, raices, sel: ["regla", "lo"], pieza: num(2) }).ok).toBe(true);
  });

  it("la igualdad con un texto fijo sí se arma", () => {
    const raices = { regla: { k: "cmp", a: resp, op: "=", b: null } as Nodo };
    expect(colocarPieza(modelo, { ...base, raices, sel: ["regla", "b"], pieza: modelo.crear("txt", texto) }).ok).toBe(true);
  });

  it("una regla abierta que ya traía la comparación se puede seguir editando", () => {
    // `. >= 1 and . <= 10` en un texto (escrita a mano): sumar un requisito no la bloquea.
    const raices = { regla: { k: "entre", a: resp, lo: num(1), hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: null, pieza: modelo.crear("llena", texto) });
    expect(r.ok).toBe(true);
  });
});
