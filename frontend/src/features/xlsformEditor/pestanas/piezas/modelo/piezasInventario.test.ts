// Piezas del inventario del editor (06.12): hace N días (D3), `\d` y "sin espacios" en "tiene la forma" (D4), contiene,
// empieza con, concat de varios textos, el mayor y el menor de varios valores y una opción en un lugar fijo (D5), como
// máximo N vueltas cumplen (C5) y la suma, el mayor y el menor en las vueltas que cumplen (C7). Cada una se escribe, se
// vuelve a leer igual (la regla abierta queda como venía) y aparece en la paleta donde corresponde.
import { describe, expect, it } from "vitest";
import { aXlsform, deXlsform } from "./index";
import { gruposDePaleta } from "./catalogo";
import { leerFormato } from "./lector";
import { leer as leerEnLlano } from "./lectura";
import { ctxC, ctxR } from "./pruebas/contexto";
import type { Nodo } from "../tipos";

type Ctx = ReturnType<typeof ctxC>;
const ida = (n: Nodo, ctx: Ctx = ctxC()) => {
  const e = aXlsform(n, ctx);
  return { texto: e.texto, completa: e.completa, vuelta: deXlsform(e.texto, ctx) };
};
/** Una regla escrita a mano se abre como piezas y se vuelve a escribir igual. */
const igual = (texto: string, ctx: Ctx) => {
  const n = deXlsform(texto, ctx);
  expect(n).not.toBeNull();
  expect(aXlsform(n, ctx).texto).toBe(texto);
  return n!;
};
const piezasDe = (ctx: Ctx) => gruposDePaleta(ctx).flatMap((g) => g.piezas);

describe("hace N días (D3)", () => {
  it("una fecha no más antigua que 30 días se arma y se abre", () => {
    const ctx = ctxR("internet_desde");
    const n = igual(". >= today() - 30", ctx);
    expect(n).toEqual({ k: "cmp", a: { k: "resp" }, op: ">=", b: { k: "haceDias", n: 30 } });
    expect(leerEnLlano(n, ctx)).toContain("hoy menos 30 días");
  });
  it("entra como extremo de está entre", () => {
    const n = igual(". >= today() - 396 and . <= today()", ctxR("internet_desde"));
    expect(n.k).toBe("entre");
  });
  it("sin cifra queda incompleta", () => {
    expect(aXlsform({ k: "haceDias" }, ctxC()).completa).toBe(false);
  });
  it("se ofrece en fechas y en Cálculos, no en un número", () => {
    expect(piezasDe(ctxR("internet_desde"))).toContain("haceDias");
    expect(piezasDe(ctxR("peso"))).not.toContain("haceDias");
    expect(piezasDe(ctxC())).toContain("haceDias");
  });
});

describe("formas con \\d y sin espacios (D4)", () => {
  it("\\d es dígitos y se escribe igual", () => {
    expect(leerFormato("^\\d{8}$")).toEqual([{ cl: "dig", n: 8, re: "\\d" }]);
    expect(leerFormato("^9\\d{8}$")).toEqual([{ cl: "fijo", n: 1, t: "9" }, { cl: "dig", n: 8, re: "\\d" }]);
    igual("regex(., '^\\d{8}$')", ctxR("afiliacion"));
    igual("regex(., '^9\\d{8}$')", ctxR("afiliacion"));
  });
  it("\\S y [^ ] son caracteres sin espacios", () => {
    expect(leerFormato("^\\S+$")).toEqual([{ cl: "sinEspacio", n: 1, q: "min", re: "\\S" }]);
    expect(leerFormato("^[^ ]+$")).toEqual([{ cl: "sinEspacio", n: 1, q: "min" }]);
    igual("regex(., '^\\S+$')", ctxR("nombre_m"));
    igual("regex(., '^[^ ]+$')", ctxR("nombre_m"));
  });
  it("si la parte cambia de clase, se escribe la de la clase nueva", () => {
    const ctx = ctxR("afiliacion");
    const n: Nodo = { k: "formato", a: { k: "resp" }, fmt: "propio", partes: [{ cl: "mayus", n: 2, re: "\\d" }] };
    expect(aXlsform(n, ctx).texto).toBe("regex(., '^[A-Z]{2}$')");
  });
});

describe("contiene, empieza con, unir varios, mayor y menor de varios, opción en un lugar fijo (D5)", () => {
  it("contiene y empieza con, en una restricción de texto", () => {
    const ctx = ctxR("afiliacion");
    expect(igual("not(contains(., ' '))", ctx)).toEqual({ k: "no", x: { k: "contiene", a: { k: "resp" }, b: { k: "txt", v: " " } } });
    expect(igual("starts-with(., '9')", ctx).k).toBe("empiezaCon");
    expect(leerEnLlano(deXlsform("starts-with(., '9')", ctx), ctx)).toContain("empieza con");
    expect(piezasDe(ctx)).toEqual(expect.arrayContaining(["contiene", "empiezaCon"]));
    expect(piezasDe(ctxR("peso"))).not.toContain("contiene");
  });
  it("contiene dentro de según el caso, en un cálculo", () => {
    igual("if(contains(${afiliacion}, '-'), 'con guion', 'sin guion')", ctxC());
  });
  it("concat de tres o más textos se abre y se escribe igual", () => {
    const n = igual("concat(${nombre_m}, ' ', ${afiliacion}, '.')", ctxC());
    // Un solo bloque "unir textos" con una fila por parte (antes, "unir" dentro de "unir").
    expect(n.k).toBe("unirTextos");
    expect(n.items).toHaveLength(4);
  });
  it("el mayor y el menor de varios valores", () => {
    const n = igual("max(${hombres}, ${mujeres}, 1)", ctxC());
    expect(n).toMatchObject({ k: "mayorDe" });
    expect(n.items).toHaveLength(3);
    expect(igual("min(${hombres}, ${mujeres})", ctxC()).k).toBe("menorDe");
    expect(leerEnLlano(n, ctxC())).toContain("el mayor de");
    expect(piezasDe(ctxC())).toEqual(expect.arrayContaining(["mayorDe", "menorDe"]));
  });
  it("una opción marcada en un lugar fijo se escribe contada desde 0", () => {
    const n = igual("selected-at(${programas}, 0)", ctxC());
    expect(n).toEqual({ k: "opcionN", pm: "programas", lugar: { k: "num", v: 1 } });
    igual("selected-at(${programas}, ${nota} - 1)", ctxC());
  });
});

describe("como máximo N vueltas cumplen (C5)", () => {
  it("un solo jefe de hogar entre los miembros", () => {
    const ctx = ctxR("parentesco");
    const n: Nodo = { k: "maxVueltas", n: 1, c: { k: "cmp", a: { k: "resp" }, op: "=", b: { k: "txt", v: "1" } } };
    const r = ida(n, ctx);
    expect(r.texto).toBe("count(/data/miembros[parentesco = '1']) <= 1");
    expect(r.completa).toBe(true);
    // La respuesta dentro de la vuelta se cita por su nombre: al abrirla vuelve como la respuesta.
    expect(r.vuelta).toEqual({ ...n, c: { k: "cmp", a: { k: "resp", propia: "parentesco" }, op: "=", b: { k: "txt", v: "1" } } });
    expect(aXlsform(r.vuelta, ctx).texto).toBe(r.texto);
    expect(leerEnLlano(n, ctx)).toContain("como máximo 1 vueltas cumplen que");
  });
  it("con otra pregunta de la vuelta", () => {
    igual("count(/data/miembros[edad_m >= 18]) <= 2", ctxR("nombre_m"));
  });
  it("solo en una pregunta dentro de una repetición", () => {
    expect(piezasDe(ctxR("parentesco"))).toContain("maxVueltas");
    expect(piezasDe(ctxR("peso"))).not.toContain("maxVueltas");
  });
});

describe("suma, mayor y menor en las vueltas que cumplen (C7)", () => {
  it("se escriben con la ruta filtrada y se abren igual", () => {
    const n: Nodo = { k: "sumaDonde", pr: "edad_m", c: { k: "cmp", a: { k: "preg", id: "parentesco" }, op: "!=", b: { k: "txt", v: "1" } } };
    const r = ida(n);
    expect(r.texto).toBe("sum(/data/miembros[parentesco != '1']/edad_m)");
    expect(r.vuelta).toEqual(n);
    expect(igual("max(/data/miembros[edad_m >= 18]/edad_m)", ctxC()).k).toBe("mayorDonde");
    expect(igual("min(/data/miembros[edad_m >= 18]/edad_m)", ctxC()).k).toBe("menorDonde");
    expect(leerEnLlano(n, ctxC())).toContain("en las vueltas en que");
  });
  it("sin pregunta elegida queda incompleta", () => {
    expect(aXlsform({ k: "sumaDonde", pr: null, c: null }, ctxC()).completa).toBe(false);
  });
  it("se ofrecen en Cálculos", () => {
    expect(piezasDe(ctxC())).toEqual(expect.arrayContaining(["sumaDonde", "mayorDonde", "menorDonde"]));
  });
});

describe("rutas dentro de secciones en las piezas nuevas", () => {
  it("la repetición dentro de una sección se escribe con la sección y se vuelve a abrir", () => {
    const r = { ...ctxR("parentesco"), rutasRepeticion: { miembros: "Part1/miembros" } };
    const c = { ...ctxC(), rutasRepeticion: { miembros: "Part1/miembros" } };
    igual("count(/data/Part1/miembros[parentesco = '1']) <= 1", r);
    igual("sum(/data/Part1/miembros[edad_m >= 18]/edad_m)", c);
  });
});
