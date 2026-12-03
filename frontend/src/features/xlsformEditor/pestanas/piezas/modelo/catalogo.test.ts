// Catálogo, paleta y el contrato de la brújula: ninguna pieza ni grupo de la paleta trae algo elegido por el analista.
import { describe, expect, it } from "vitest";
import type { ClavePieza, ContextoArmador, Nodo } from "../tipos";
import { crear } from "./arbol";
import { CLAVES, PIEZAS, gruposDePaleta } from "./catalogo";
import { ctxC, ctxR, ctxVacio } from "./pruebas/contexto";

// Campos que nombran algo del formulario o que escribe el analista: una pieza nueva los trae vacíos.
const ELIGE_EL_ANALISTA = ["id", "p1", "ps", "ops", "pm", "opm", "pc", "pr", "pf", "rep", "opcion", "tabla", "col", "clave", "sep"] as const;
// Piezas hijas que una pieza nueva sí trae: el sujeto de una restricción, la cifra de un control numérico y el "hoy"
// de "los días entre" (valores de arranque de un control, no una respuesta sugerida).
const HIJAS_PERMITIDAS = new Set<ClavePieza>(["resp", "num", "hoy"]);

/** Lo que una pieza nueva trae preparado para el analista. Vacío si cumple la brújula. */
export function sugerencias(n: Nodo, ruta: string = n.k): string[] {
  const s: string[] = [];
  for (const campo of ELIGE_EL_ANALISTA) {
    const v = n[campo];
    if (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== "") s.push(`${ruta}.${campo}`);
  }
  if (n.k === "txt" && n.v !== "") s.push(`${ruta}.v`);
  for (const [i, e] of (n.eq ?? []).entries()) if (e.ops.length) s.push(`${ruta}.eq.${i}.ops`);
  for (const campo of ["a", "b", "c", "x", "lo", "hi", "lugar", "sino"] as const) {
    const h = n[campo];
    if (!h) continue;
    if (!HIJAS_PERMITIDAS.has(h.k)) s.push(`${ruta}.${campo}=${h.k}`);
    s.push(...sugerencias(h, `${ruta}.${campo}`));
  }
  for (const [i, h] of (n.items ?? []).entries()) if (h) s.push(`${ruta}.items.${i}=${h.k}`);
  for (const [i, c] of (n.casos ?? []).entries()) if (c.c || c.v) s.push(`${ruta}.casos.${i}`);
  return s;
}

const contextos: [string, ContextoArmador][] = [
  ["restricción de opción múltiple", ctxR("servicios")],
  ["restricción numérica", ctxR("nota")],
  ["cálculo", ctxC()],
  ["formulario vacío", ctxVacio("calculo")],
];

describe("brújula: nada viene preparado", () => {
  for (const [nombre, ctx] of contextos) {
    it(`ninguna pieza nueva trae valores sugeridos (${nombre})`, () => {
      const halladas = CLAVES.flatMap((k) => sugerencias(crear(k, ctx)));
      expect(halladas).toEqual([]);
    });
  }

  it("un texto arranca vacío y una equivalencia sin categorías", () => {
    expect(crear("txt", ctxC())).toEqual({ k: "txt", v: "" });
    expect(crear("equivale", ctxC()).eq).toEqual([{ ops: [], v: 0 }]);
    expect(crear("sumaP", ctxC()).ps).toEqual([]);
  });

  it("el contrato discrimina: una pieza con un valor sugerido lo pone en rojo", () => {
    // Las sugerencias que traía el prototipo con su proyecto de práctica.
    expect(sugerencias({ k: "txt", v: "favorable" })).toEqual(["txt.v"]);
    expect(sugerencias({ k: "marcada", pm: "servicios", opm: "agua" })).toEqual(["marcada.pm", "marcada.opm"]);
    expect(sugerencias({ k: "equivale", p1: null, eq: [{ ops: ["4", "5"], v: 1 }], resto: "no" })).toEqual(["equivale.eq.0.ops"]);
    expect(sugerencias({ k: "opcionN", lugar: { k: "vuelta" }, pm: null })).toEqual(["opcionN.lugar=vuelta"]);
    expect(sugerencias({ k: "juntarV", pr: null, sep: ", " })).toEqual(["juntarV.sep"]);
    expect(sugerencias({ k: "y", items: [{ k: "llena", a: { k: "resp" } }, null] })).toEqual(["y.items.0=llena"]);
  });

  it("la paleta no tiene un grupo de sugeridas ni de atajos", () => {
    for (const [, ctx] of contextos) {
      for (const g of gruposDePaleta(ctx)) expect(g.titulo).not.toMatch(/sugerid|más usad|para empezar|recomendad|galer/i);
    }
  });
});

describe("paleta por modo y tipo de pregunta", () => {
  const claves = (ctx: ContextoArmador) => gruposDePaleta(ctx).flatMap((g) => g.piezas);

  it("en opción múltiple no se compara con números y aparecen las opciones marcadas", () => {
    const g = gruposDePaleta(ctxR("servicios"));
    expect(g.find((x) => x.categoria === "comparar")?.piezas).toEqual(["llena", "esOpcion"]);
    expect(g.find((x) => x.categoria === "opciones")?.titulo).toBe("Opciones marcadas");
    expect(claves(ctxR("servicios"))).not.toContain("entre");
  });

  it("formato solo en texto; decimales y número entero solo en decimal; suma igual solo en numéricas", () => {
    expect(claves(ctxR("afiliacion"))).toContain("formato");
    expect(claves(ctxR("nota"))).not.toContain("formato");
    expect(claves(ctxR("pago_agua"))).toEqual(expect.arrayContaining(["esEntero", "decimales", "sumaIgual"]));
    expect(claves(ctxR("nota"))).not.toContain("decimales");
    expect(claves(ctxR("afiliacion"))).not.toContain("sumaIgual");
  });

  it("en opción única no se ofrece está entre ni la comparación", () => {
    const c = claves(ctxR("prio_2"));
    expect(c).not.toContain("entre");
    expect(c).not.toContain("cmp");
    expect(c).toContain("distinta");
  });

  it("cálculos: decidir, operar, valores, opciones, repeticiones, fechas y texto", () => {
    expect(gruposDePaleta(ctxC()).map((g) => g.titulo)).toEqual(["Decidir", "Operar", "Valores", "Opciones marcadas", "Repeticiones", "Fechas", "Texto"]);
    expect(claves(ctxC())).not.toContain("resp");
  });

  it("cada pieza de la paleta declara ese modo y tiene nombre", () => {
    for (const [, ctx] of contextos) {
      for (const k of claves(ctx)) {
        expect(PIEZAS[k].modos, k).toContain(ctx.modo);
        expect(PIEZAS[k].nombre.length, k).toBeGreaterThan(0);
      }
    }
  });

  it("los huecos de la plantilla usan lugar, nunca n", () => {
    for (const k of CLAVES) expect(PIEZAS[k].plantilla.filter((t) => t === "$n"), k).toEqual([]);
    expect(PIEZAS.opcionN.plantilla).toContain("$lugar");
    expect(PIEZAS.enVuelta.plantilla).toContain("$lugar");
  });
});
