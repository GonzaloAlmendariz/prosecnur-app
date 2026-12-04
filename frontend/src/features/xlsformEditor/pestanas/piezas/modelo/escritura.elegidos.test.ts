// Un control de la pieza sin elegir deja la escritura incompleta. Cada pieza de la paleta se arma entera (huecos
// llenos, controles elegidos) y luego se vacía un control a la vez con "", null y []: la escritura tiene que quedar
// incompleta, porque una regla incompleta no se guarda. Nace de `count(/data/[1 > 0])` con completa=true: "en cuántas
// vueltas de" con la repetición en "" pasaba por el `??` de la escritura.
// Los opcionales legítimos (un texto fijo vacío, el separador de "juntar las respuestas") siguen dando una regla completa.
import { describe, expect, it } from "vitest";
import type { ClavePieza, ContextoArmador, Nodo } from "../tipos";
import { crear } from "./arbol";
import { CLAVES, gruposDePaleta } from "./catalogo";
import { aXlsform } from "./escritura";
import { ctxC, ctxR } from "./pruebas/contexto";

// Un valor elegido válido para cada control de una pieza (campos que no son piezas hijas).
const ELEGIDO: Record<string, unknown> = {
  id: "peso", p1: "conoc_1", ps: ["hombres", "mujeres"], ops: ["a"], pm: "servicios", opm: "agua", pc: "conoc_1",
  pr: "edad_m", pf: "fecha_nac", rep: "miembros", ff: "%Y", tabla: "precios", col: "precio", clave: "codigo",
  opcion: "agua", op: "=", aop: "+", n: 2, v: 1, sep: ", ",
};
// Controles que pueden quedar vacíos sin dejar la regla a medias.
const OPCIONALES: Partial<Record<ClavePieza, string[]>> = { txt: ["v"], juntarV: ["sep"] };
const HIJAS = new Set(["a", "b", "c", "x", "lo", "hi", "lugar", "sino"]);
const VACIOS: unknown[] = ["", null, []];

const hoja: Nodo = { k: "num", v: 1 };

/** La pieza recién creada con sus huecos llenos y sus controles elegidos. */
function entera(k: ClavePieza, ctx: ContextoArmador): Nodo {
  const n: Record<string, unknown> = { ...crear(k, ctx) };
  for (const campo of Object.keys(n)) {
    if (HIJAS.has(campo)) n[campo] = n[campo] ?? hoja;
    else if (campo === "items") n.items = [hoja, hoja];
    else if (campo === "casos") n.casos = [{ c: hoja, v: hoja }];
    else if (campo === "eq") n.eq = [{ ops: ["a"], v: 1 }];
    else if (campo in ELEGIDO && !(k === "txt" && campo === "v")) n[campo] = ELEGIDO[campo];
  }
  return n as unknown as Nodo;
}

/** Controles de la pieza que se eligen y no son opcionales. */
function controles(k: ClavePieza, ctx: ContextoArmador): string[] {
  const opc = OPCIONALES[k] ?? [];
  return Object.keys(crear(k, ctx)).filter((c) => c in ELEGIDO && !opc.includes(c));
}

const TIPOS = ["integer", "decimal", "text", "select_one", "select_multiple", "date", "datetime"];
const POR_TIPO: Record<string, string> = {
  integer: "nota", decimal: "peso", text: "afiliacion", select_one: "conoc_1", select_multiple: "servicios",
  date: "fecha_nac", datetime: "inicio",
};
const CONTEXTOS: [string, ContextoArmador][] = [
  ...TIPOS.map((t): [string, ContextoArmador] => [`restricción ${t}`, ctxR(POR_TIPO[t]!)]),
  ["cálculo", ctxC()],
];

describe("un control sin elegir deja la escritura incompleta", () => {
  it("la pregunta de práctica de cada tipo es de ese tipo", () => {
    for (const t of TIPOS) expect(ctxR(POR_TIPO[t]!).actual.tipo).toBe(t);
  });

  it("cada pieza de la paleta armada entera se escribe completa", () => {
    for (const [nombre, ctx] of CONTEXTOS) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        expect(aXlsform(entera(k, ctx), ctx).completa, `${k} en ${nombre}`).toBe(true);
      }
    }
  });

  it("vaciar un control elegido, uno a la vez, deja incompleta cada pieza de la paleta", () => {
    const completas: string[] = [];
    let probados = 0;
    for (const [nombre, ctx] of CONTEXTOS) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        for (const campo of controles(k, ctx)) {
          for (const vacio of VACIOS) {
            const n = { ...entera(k, ctx), [campo]: vacio } as Nodo;
            const e = aXlsform(n, ctx);
            probados++;
            if (e.completa) completas.push(`${k}.${campo}=${JSON.stringify(vacio)} en ${nombre}: ${e.texto}`);
          }
        }
      }
    }
    expect(probados).toBeGreaterThan(100);
    expect(completas).toEqual([]);
  });

  it("también las piezas que solo abre el lector (fuera de la paleta)", () => {
    const ctx = ctxC();
    const completas: string[] = [];
    for (const k of CLAVES) {
      for (const campo of controles(k, ctx)) {
        for (const vacio of VACIOS) {
          const e = aXlsform({ ...entera(k, ctx), [campo]: vacio } as Nodo, ctx);
          if (e.completa) completas.push(`${k}.${campo}=${JSON.stringify(vacio)}: ${e.texto}`);
        }
      }
    }
    expect(completas).toEqual([]);
  });

  it("una opción en blanco dentro de las elegidas también deja la escritura incompleta", () => {
    const ctx = ctxC();
    for (const n of [
      { k: "esOpcion", p1: "conoc_1", ops: ["a", ""] },
      { k: "contarEn", ps: ["conoc_1", ""], ops: ["a"] },
      { k: "equivale", p1: "conoc_1", eq: [{ ops: ["a", ""], v: 1 }], resto: "no" },
      { k: "sumaP", ps: ["conoc_1"], eq: [{ ops: [], v: 1 }, { ops: ["a"], v: 2 }], resto: "cero" },
    ] as Nodo[]) {
      expect(aXlsform(n, ctx).completa, n.k).toBe(false);
    }
  });

  it("una pila o una lista sin requisitos no se escribe vacía", () => {
    const ctx = ctxC();
    for (const k of ["y", "o", "sumaDe", "promedioDe"] as const) {
      expect(aXlsform({ k, items: [] }, ctx).completa, k).toBe(false);
    }
  });

  it("los opcionales legítimos vacíos no cuentan como falta", () => {
    const ctx = ctxC();
    expect(aXlsform({ k: "txt", v: "" }, ctx)).toEqual({ texto: "''", completa: true });
    expect(aXlsform({ k: "juntarV", pr: "nombre_m", sep: "" }, ctx)).toEqual({ texto: "join('', ${nombre_m})", completa: true });
  });

  it("redondear sin cifra queda por completar: los decimales los escribe el analista", () => {
    expect(aXlsform({ k: "redondear", a: hoja }, ctxC())).toEqual({ texto: "round(1, …)", completa: false });
  });

  it("el caso medido: en cuántas vueltas de una repetición sin elegir", () => {
    const e = aXlsform({ k: "cuentaDonde", rep: "", c: { k: "cmp", a: hoja, op: ">", b: { k: "num", v: 0 } } }, ctxC());
    expect(e.completa).toBe(false);
  });
});
