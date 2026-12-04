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
// En una pregunta de texto, el sujeto de una comparación de orden es "cuántos caracteres tiene" la respuesta.
const HIJAS_PERMITIDAS = new Set<ClavePieza>(["resp", "num", "hoy", "largo"]);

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
  ["restricción de texto", ctxR("afiliacion")],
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

  it("en una fecha no se ofrecen el año actual ni cuántos caracteres tiene; sí un número para los días entre", () => {
    for (const n of ["fecha_nac", "inicio"]) {
      const c = claves(ctxR(n));
      expect(c, n).not.toContain("anio");
      expect(c, n).not.toContain("largo");
      expect(c, n).toEqual(expect.arrayContaining(["hoy", "dias", "num", "entre", "cmp"]));
    }
    expect(claves(ctxR("nota"))).toContain("anio");
  });

  it("los valores se ofrecen solo si alguna condición los recibe: una comparación de la paleta o la que abre el lector", () => {
    const comparaValores = (k: ClavePieza) =>
      PIEZAS[k].forma === "condicion" && PIEZAS[k].plantilla.filter((t) => t.startsWith("$")).length >= 2;
    for (const n of ["nota", "pago_agua", "afiliacion", "fecha_nac", "inicio"]) {
      const c = claves(ctxR(n));
      expect(c.some(comparaValores), n).toBe(true);
      expect(c.filter((k) => PIEZAS[k].forma === "valor").length, n).toBeGreaterThan(0);
    }
    // Opción múltiple: ninguna condición recibe un valor suelto.
    expect(claves(ctxR("servicios")).filter((k) => PIEZAS[k].forma === "valor")).toEqual([]);
    for (const g of gruposDePaleta(ctxR("servicios"))) expect(g.piezas.length, g.titulo).toBeGreaterThan(0);
  });

  it("en opción única se ofrecen la respuesta, un número y un texto, pero no fechas ni texto", () => {
    // `. != '0'` (HSVG2026) se abre como "la respuesta es distinta de 0": el hueco vaciado se vuelve a llenar con estas.
    const g = gruposDePaleta(ctxR("prio_2"));
    expect(g.find((x) => x.categoria === "valor")?.piezas).toEqual(["resp", "num", "txt"]);
    expect(g.map((x) => x.categoria)).not.toContain("fecha");
    expect(g.map((x) => x.categoria)).not.toContain("texto");
    expect(gruposDePaleta(ctxR("servicios")).map((x) => x.categoria)).not.toContain("valor");
  });

  it("sin mezclar unidades: hoy y los días entre solo en fechas, el año actual solo en números, sin texto fijo en fechas", () => {
    const hora = { ...ctxR("hora_sale"), actual: { ...ctxR("hora_sale").actual, tipo: "time" } };
    const casos: [string, ClavePieza[], ClavePieza[]][] = [
      ["afiliacion", ["hoy", "dias", "anio"], ["txt", "num", "resp"]],
      ["nota", ["hoy", "dias", "txt"], ["anio", "num"]],
      ["fecha_nac", ["anio", "txt"], ["hoy", "dias", "num", "resp"]],
    ];
    for (const [n, sin, con] of casos) {
      const c = claves(ctxR(n));
      for (const k of sin) expect(c, `${k} en ${n}`).not.toContain(k);
      for (const k of con) expect(c, `${k} en ${n}`).toContain(k);
    }
    for (const k of ["hoy", "dias", "anio", "txt"] as const) expect(claves(hora), k).not.toContain(k);
  });

  it("en una restricción, hoy y los días entre solo en fechas con día y el año actual solo en números, en todo tipo", () => {
    // Una lista de exclusión dejaba "hoy" en los tipos que no nombraba (nota, código de barras, punto GPS, rank).
    const TIPOS = ["integer", "decimal", "range", "text", "select_one", "select_multiple", "select_one_from_file",
      "select_multiple_from_file", "rank", "date", "datetime", "time", "note", "calculate", "barcode", "geopoint",
      "geotrace", "geoshape", "image", "audio", "video", "file", "acknowledge", "hidden", "trigger", "start", "end", "today"];
    const fuera: string[] = [];
    for (const tipo of TIPOS) {
      const base = ctxR("nota");
      const c = claves({ ...base, actual: { ...base.actual, tipo } });
      for (const k of ["hoy", "dias"] as const) if (c.includes(k) && tipo !== "date" && tipo !== "datetime") fuera.push(`${k} en ${tipo}`);
      if (c.includes("anio") && !["integer", "decimal", "range"].includes(tipo)) fuera.push(`anio en ${tipo}`);
    }
    expect(fuera).toEqual([]);
    for (const n of ["fecha_nac", "inicio"]) expect(claves(ctxR(n)), n).toEqual(expect.arrayContaining(["hoy", "dias"]));
    // En un cálculo, "hoy" sigue en la paleta: un cálculo no tiene el tipo de una respuesta.
    expect(claves(ctxC())).toContain("hoy");
  });

  it("en una hora sin otra pregunta de hora no se ofrecen está entre ni la comparación (H2)", () => {
    // El otro lado de la comparación de una hora solo puede ser otra hora: sin ninguna, no tendría con qué llenarse.
    const base = ctxR("hora_sale");
    const hora = { ...base, actual: { ...base.actual, tipo: "time" } };
    const g = gruposDePaleta(hora);
    const c = g.flatMap((x) => x.piezas);
    expect(c).not.toContain("entre");
    expect(c).not.toContain("cmp");
    expect(c).toContain("llena");
    // La respuesta queda para volver a llenar el hueco de una regla leída (`. > ${hora_ini}`); ni cifra ni texto.
    expect(c.filter((k) => PIEZAS[k].forma === "valor")).toEqual(["resp"]);
    for (const x of g) expect(x.piezas.length, x.titulo).toBeGreaterThan(0);
    expect(claves(ctxR("fecha_nac"))).toEqual(expect.arrayContaining(["entre", "cmp"]));
  });

  it("en una hora con otra pregunta de hora vuelven está entre y la comparación, sin cifra ni texto (6 y 7)", () => {
    const base = ctxR("hora_sale");
    const hora: ContextoArmador = {
      ...base,
      actual: { ...base.actual, tipo: "time" },
      preguntas: [...base.preguntas, { nombre: "hora_ini", tipo: "time", enunciado: "Hora de inicio", repeticion: null }],
    };
    const c = claves(hora);
    expect(c).toEqual(expect.arrayContaining(["entre", "cmp", "llena", "resp"]));
    expect(c).not.toContain("num");
    expect(c).not.toContain("txt");
    // Con la pregunta actual como única hora, no cuenta como otra.
    const sola: ContextoArmador = { ...hora, preguntas: base.preguntas };
    expect(claves(sola)).not.toContain("cmp");
    // El sujeto de la comparación es la respuesta y el otro lado arranca como hueco.
    expect(crear("cmp", hora)).toEqual({ k: "cmp", a: { k: "resp" }, op: ">", b: null });
    expect(crear("entre", hora)).toEqual({ k: "entre", a: { k: "resp" }, lo: null, hi: null });
  });

  it("en un número no se ofrece un texto (H4)", () => {
    for (const n of ["nota", "pago_agua"]) {
      expect(claves(ctxR(n)), n).not.toContain("txt");
      expect(claves(ctxR(n)), n).toEqual(expect.arrayContaining(["resp", "num"]));
    }
    const base = ctxR("nota");
    expect(claves({ ...base, actual: { ...base.actual, tipo: "range" } })).not.toContain("txt");
    // En un texto y en opción única sigue: ahí se compara por igualdad.
    expect(claves(ctxR("afiliacion"))).toContain("txt");
    expect(claves(ctxR("prio_2"))).toContain("txt");
    // En un cálculo sigue.
    expect(claves(ctxC())).toContain("txt");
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
