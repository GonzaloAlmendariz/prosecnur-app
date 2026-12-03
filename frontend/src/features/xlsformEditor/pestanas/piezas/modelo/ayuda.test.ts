// Ayuda por pieza: cada pieza de la paleta tiene su explicación, los ejemplos salen del formulario abierto y los pasos
// de la animación arman el ejemplo pieza por pieza.
import { describe, expect, it } from "vitest";
import type { ContextoArmador, Nodo } from "../tipos";
import { AYUDA, pasosEjemplo } from "./ayuda";
import { gruposDePaleta } from "./catalogo";
import { aXlsform } from "./escritura";
import { leer } from "./lectura";
import { probar } from "./probar";
import { ctxC, ctxR, ctxVacio } from "./pruebas/contexto";

const contextos: ContextoArmador[] = [ctxR("servicios"), ctxR("nota"), ctxR("afiliacion"), ctxR("pago_agua"), ctxC()];

describe("ayuda por pieza", () => {
  it("cada pieza de la paleta tiene explicación y un ejemplo completo en el formulario de práctica", () => {
    for (const ctx of contextos) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        const a = AYUDA[k];
        expect(a?.descripcion, k).toBeTruthy();
        const crear = a!.ejemplo[ctx.modo] ?? a!.ejemplo.restriccion ?? a!.ejemplo.calculo;
        const ej = crear!(ctx);
        expect(ej, `${k} en ${ctx.actual.nombre}`).not.toBeNull();
        expect(aXlsform(ej, ctx).completa, k).toBe(true);
        expect(leer(ej, ctx), k).not.toContain("…");
      }
    }
  });

  it("sin preguntas que sirvan no inventa un ejemplo", () => {
    const vacio = ctxVacio("calculo");
    expect(AYUDA.sumaP?.ejemplo.calculo?.(vacio)).toBeNull();
    expect(AYUDA.cuentaDonde?.ejemplo.calculo?.(vacio)).toBeNull();
    expect(AYUDA.incluye?.ejemplo.restriccion?.(ctxVacio("restriccion"))).toBeNull();
  });

  it("los datos de ejemplo dan el resultado que explica la ayuda", () => {
    const N = ctxR("nota");
    const r = (k: keyof typeof AYUDA) => {
      const a = AYUDA[k]!;
      return probar(a.ejemplo.restriccion!(N), N, a.datos!.restriccion!);
    };
    expect(r("entre")).toBe(true);
    expect(r("cmp")).toBe(false);
    expect(r("llena")).toBe(false);
    expect(r("esEntero")).toBe(false);
    expect(r("o")).toBe(true);
    expect(r("no")).toBe(false);
  });

  it("los textos de ayuda siguen las reglas de redacción", () => {
    for (const [k, a] of Object.entries(AYUDA)) {
      expect(a.descripcion, k).not.toMatch(/[\u00b7\u2014\u00ab\u00bb\u2026]/);
      expect(a.descripcion, k).toMatch(/\.$/);
    }
  });
});

describe("pasosEjemplo", () => {
  it("arranca con la pieza vacía y suma una pieza hija por paso hasta el ejemplo", () => {
    const fin: Nodo = { k: "redondear", a: { k: "arit", a: { k: "preg", id: "peso" }, aop: "div", b: { k: "num", v: 2 } }, n: 1 };
    const pasos = pasosEjemplo(fin);
    expect(pasos[0]).toEqual({ nodo: { k: "redondear", a: null, n: 1 }, nuevo: null, antes: null });
    expect(pasos.map((p) => p.nuevo)).toEqual([null, ["a"], ["a", "a"], ["a", "b"]]);
    expect(pasos.at(-1)!.nodo).toEqual(fin);
  });

  it("los campos elegidos entran antes que las piezas, y las equivalencias en un paso", () => {
    const fin: Nodo = { k: "equivale", p1: "conf_1", eq: [{ ops: ["5"], v: 1 }], resto: "no" };
    const pasos = pasosEjemplo(fin);
    expect(pasos[0]!.nodo).toEqual({ k: "equivale", p1: null, eq: [{ ops: [], v: 0 }], resto: "no" });
    expect(pasos.map((p) => p.nuevo)).toEqual([null, ["p1"], ["eq"]]);
    expect(pasos.at(-1)!.nodo).toEqual(fin);
  });

  it("no muta el ejemplo", () => {
    const fin: Nodo = { k: "si", casos: [{ c: { k: "cmp", a: { k: "preg", id: "n_miembros" }, op: ">", b: { k: "num", v: 6 } }, v: { k: "txt", v: "grande" } }], sino: { k: "txt", v: "pequeño" } };
    const copia = structuredClone(fin);
    pasosEjemplo(fin);
    expect(fin).toEqual(copia);
  });
});
