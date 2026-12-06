// Piezas agregadas el 2026-12-06 (capacitación de Formularios): "una parte de un texto" (substr), "como fecha y hora"
// (date-time), "una fecha y hora escrita como" (format-date-time) y la restricción "no se repite en otra vuelta"
// (decisión de Gonzalo del 06.12). Cada una se escribe, se vuelve a leer igual y aparece en la paleta donde corresponde.
import { describe, expect, it } from "vitest";
import { aXlsform, deXlsform } from "./index";
import { gruposDePaleta } from "./catalogo";
import { leer as leerEnLlano } from "./lectura";
import { ctxC, ctxR } from "./pruebas/contexto";
import type { Nodo } from "../tipos";

const ida = (n: Nodo, ctx = ctxC()) => {
  const e = aXlsform(n, ctx);
  return { texto: e.texto, completa: e.completa, vuelta: deXlsform(e.texto, ctx) };
};
const piezasDe = (ctx: ReturnType<typeof ctxC>) => gruposDePaleta(ctx).flatMap((g) => g.piezas);

describe("una parte de un texto (substr)", () => {
  const n: Nodo = { k: "parte", a: { k: "preg", id: "afiliacion" }, lo: { k: "num", v: 1 }, hi: { k: "num", v: 3 } };
  it("del 1 al 3 escribe substr desde 0 y se vuelve a leer", () => {
    const r = ida(n);
    expect(r.texto).toBe("substr(${afiliacion}, 0, 3)");
    expect(r.completa).toBe(true);
    expect(r.vuelta).toEqual(n);
  });
  it("un inicio que no es una cifra se escribe restando 1 y se lee igual", () => {
    const m: Nodo = { ...n, lo: { k: "preg", id: "nota" } };
    const r = ida(m);
    expect(r.texto).toBe("substr(${afiliacion}, ${nota} - 1, 3)");
    expect(r.vuelta).toEqual(m);
  });
  it("se lee en llano", () => {
    expect(leerEnLlano(n, ctxC())).toContain("los caracteres del 1 al 3 de");
  });
});

describe("fecha y hora", () => {
  it("date-time y format-date-time ida y vuelta", () => {
    const fh: Nodo = { k: "fechaHora", a: { k: "num", v: 20454 } };
    expect(ida(fh).texto).toBe("date-time(20454)");
    expect(ida(fh).vuelta).toEqual(fh);
    const como: Nodo = { k: "fechaHoraComo", a: { k: "ahora" }, ff: "%d/%m/%Y %H:%M" };
    expect(ida(como).texto).toBe("format-date-time(now(), '%d/%m/%Y %H:%M')");
    expect(ida(como).vuelta).toEqual(como);
  });
  it("están en la paleta de Cálculos", () => {
    expect(piezasDe(ctxC())).toEqual(expect.arrayContaining(["parte", "fechaHora", "fechaHoraComo"]));
  });
});

describe("no se repite en otra vuelta", () => {
  it("cuenta las vueltas con la misma respuesta y se vuelve a leer", () => {
    const ctx = ctxR("nombre_m");
    const r = ida({ k: "unica" }, ctx);
    expect(r.texto).toBe("count(/data/miembros[nombre_m = current()]) = 1");
    expect(r.completa).toBe(true);
    expect(r.vuelta).toEqual({ k: "unica" });
  });
  it("con la repetición dentro de una sección, la ruta la incluye", () => {
    const ctx = { ...ctxR("nombre_m"), rutasRepeticion: { miembros: "Part1/miembros" }, raiz: "hogar" };
    const r = ida({ k: "unica" }, ctx);
    expect(r.texto).toBe("count(/hogar/Part1/miembros[nombre_m = current()]) = 1");
    expect(r.vuelta).toEqual({ k: "unica" });
  });
  it("solo se ofrece en una pregunta que vive en una repetición", () => {
    expect(piezasDe(ctxR("nombre_m"))).toContain("unica");
    expect(piezasDe(ctxR("afiliacion"))).not.toContain("unica");
  });
  it("fuera de una repetición queda incompleta", () => {
    expect(aXlsform({ k: "unica" }, ctxR("afiliacion")).completa).toBe(false);
  });
});
