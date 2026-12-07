// Ayuda por pieza: cada pieza de la paleta tiene su explicación, los ejemplos salen del formulario abierto y los pasos
// de la animación arman el ejemplo pieza por pieza.
import { describe, expect, it } from "vitest";
import type { ClavePieza, ContextoArmador, Nodo, OpcionPregunta, PreguntaArmador } from "../tipos";
import { AYUDA, pasosEjemplo } from "./ayuda";
import { gruposDePaleta } from "./catalogo";
import { aXlsform } from "./escritura";
import { leer } from "./lectura";
import { probar } from "./probar";
import { ctxC, ctxR, ctxVacio } from "./pruebas/contexto";

const contextos: ContextoArmador[] = [ctxR("servicios"), ctxR("nota"), ctxR("afiliacion"), ctxR("pago_agua"), ctxC()];

// Formulario mínimo sin preguntas numéricas, como el de un monitoreo con fechas, textos y opciones: dos preguntas de
// opción única con la misma lista de dos opciones, una de opción múltiple, una fecha, inicio y fin, y una repetición
// con un texto y una opción única.
type FilaMin = [nombre: string, tipo: string, lista?: string, repeticion?: string];
const MINIMO: FilaMin[] = [
  ["inicio", "start"], ["fin", "end"], ["fecha", "date"], ["fecha_visita", "date"], ["nombre", "text"], ["codigo", "text"],
  ["real", "select_one", "sino"], ["consiente", "select_one", "sino"], ["fuentes", "select_multiple", "fuentes"], ["fuente_principal", "select_one", "fuentes"],
  ["nombre_m", "text", undefined, "miembros"], ["sexo_m", "select_one", "sexo", "miembros"], ["hora", "time"], ["momento", "datetime"],
];
const LISTAS_MIN: Record<string, OpcionPregunta[]> = {
  sino: [{ nombre: "1", rotulo: "Sí" }, { nombre: "2", rotulo: "No" }],
  fuentes: [{ nombre: "radio", rotulo: "Radio" }, { nombre: "tv", rotulo: "Televisión" }],
  sexo: [{ nombre: "h", rotulo: "Hombre" }, { nombre: "m", rotulo: "Mujer" }],
};
const PREG_MIN: PreguntaArmador[] = MINIMO.map(([nombre, tipo, lista, repeticion]) => ({
  nombre, tipo, enunciado: nombre, ...(lista ? { lista } : {}), repeticion: repeticion ?? null,
}));
const minimo = (modo: ContextoArmador["modo"], actual: string, extra: PreguntaArmador[] = []): ContextoArmador => ({
  modo,
  actual: PREG_MIN.find((p) => p.nombre === actual) ?? { nombre: actual, tipo: "calculate", enunciado: actual, repeticion: null },
  preguntas: [...PREG_MIN, ...extra].filter((p) => p.nombre !== actual),
  opcionesDe: (l) => LISTAS_MIN[l] ?? [],
  repeticiones: { miembros: "Miembros del hogar" },
});
// Piezas que solo operan sobre una pregunta numérica dentro de una repetición: sin ella no hay qué mostrar.
const PIDEN_NUMERICA_EN_VUELTA = new Set<ClavePieza>(["sumaV", "promedioV", "mayorV", "menorV", "sumaDonde", "mayorDonde", "menorDonde"]);
const restriccionesMin = ["nombre", "fecha", "hora", "momento", "real", "fuentes"].map((n) => minimo("restriccion", n));

/**
 * Una restricción puede quedar sin ejemplo solo si la pieza trae "Ejemplo con datos" y esos datos no son una respuesta
 * posible del tipo (una cifra en una fecha, un código que no está en la lista), si es "se cumplen todas" en una
 * opción única sin dos categorías especiales que excluir o en una hora, o si es "es distinta de" sin otra pregunta
 * del mismo tipo.
 */
function sinEjemploPermitido(k: ClavePieza, ctx: ContextoArmador): boolean {
  // "El texto de una opción" empareja una opción única con una opción múltiple de la misma lista: sin ese par, nada.
  if (k === "textoOp" && !ctx.preguntas.some((m) => m.tipo === "select_multiple"
    && ctx.preguntas.some((u) => u.tipo === "select_one" && !!u.lista && u.lista === m.lista))) return true;
  if (ctx.modo !== "restriccion") return false;
  if (k === "y" && ctx.actual.tipo === "select_one") return true;
  // En una hora no hay comparación de orden que funcione en XPath 1.0 sin convertirla: "se cumplen todas" no tiene
  // dos condiciones coherentes que unir.
  if (k === "y" && ctx.actual.tipo === "time") return true;
  // "Es distinta de" nombra otra pregunta del mismo tipo: sin ella no hay qué mostrar.
  if (k === "distinta" && !ctx.preguntas.some((p) => p.nombre !== ctx.actual.nombre && p.tipo === ctx.actual.tipo)) return true;
  const datos = AYUDA[k]?.datos?.restriccion;
  if (!datos) return false;
  const codigos = ctx.actual.lista ? ctx.opcionesDe(ctx.actual.lista).map((o) => o.nombre) : [];
  return Object.values(datos).flat().some((v) => v !== "" && (
    ["date", "datetime", "time"].includes(ctx.actual.tipo)
    || (["select_one", "select_multiple"].includes(ctx.actual.tipo) && !codigos.includes(v))
    || (["integer", "decimal"].includes(ctx.actual.tipo) && !Number.isFinite(Number(v)))));
}

/** Claves de pieza de un árbol, recursivo. */
function piezasDe(n: unknown, out = new Set<string>()): Set<string> {
  if (!n || typeof n !== "object") return out;
  if (Array.isArray(n)) { n.forEach((x) => piezasDe(x, out)); return out; }
  const k = (n as { k?: unknown }).k;
  if (typeof k === "string") out.add(k);
  for (const v of Object.values(n)) piezasDe(v, out);
  return out;
}
/** Unidad de un valor: número, texto, fecha, hora o código de una lista. */
type Unidad = "numero" | "texto" | "fecha" | "hora" | "codigo" | "otro";
function unidadDeTipo(tipo: string): Unidad {
  if (["integer", "decimal", "range"].includes(tipo)) return "numero";
  if (tipo === "text") return "texto";
  if (["date", "datetime", "start", "end", "today"].includes(tipo)) return "fecha";
  if (tipo === "time") return "hora";
  if (["select_one", "select_multiple"].includes(tipo)) return "codigo";
  return "otro";
}
/**
 * Mezclas de unidades en un ejemplo: comparar valores de unidades distintas, contar caracteres de algo que no es un
 * texto, contar días desde algo que no es una fecha, o comparar en orden (mayor, menor) contra un texto fijo, que en
 * XPath 1.0 se convierte en número y da NaN. La igualdad con un texto fijo vale contra un número, un texto o un código.
 */
function mezclas(ej: Nodo | null, ctx: ContextoArmador): string[] {
  const out: string[] = [];
  const unidad = (n: Nodo | null | undefined): Unidad => {
    if (!n) return "otro";
    switch (n.k) {
      case "resp": return unidadDeTipo(ctx.actual.tipo);
      case "preg": return unidadDeTipo(ctx.preguntas.find((p) => p.nombre === n.id)?.tipo ?? "");
      case "num": case "anio": case "dias": case "largo": case "minutos": case "contar": case "arit": case "edad": return "numero";
      case "txt": return "texto";
      case "hoy": case "ahora": case "haceDias": return "fecha";
      default: return "otro";
    }
  };
  const orden = new Set(["<", "<=", ">", ">="]);
  const visitar = (n: unknown): void => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { n.forEach(visitar); return; }
    const x = n as Nodo;
    const lados: [Nodo | null | undefined, Nodo | null | undefined][] =
      x.k === "cmp" ? [[x.a, x.b]] : x.k === "entre" ? [[x.a, x.lo], [x.a, x.hi]] : [];
    for (const [a, b] of lados) {
      const ua = unidad(a), ub = unidad(b);
      if ((x.k === "entre" || orden.has(x.op ?? "")) && (a?.k === "txt" || b?.k === "txt")) out.push(`orden contra un texto fijo (${ua}, ${ub})`);
      else if (ua !== ub) {
        // Igualdad con un texto fijo contra un número o un código (`. != '0'`), o un código contra una cifra.
        const literal = a?.k === "txt" || b?.k === "txt";
        const igualdad = x.k === "cmp" && (x.op === "=" || x.op === "!=");
        const otra = a?.k === "txt" ? ub : ua;
        const permitida = (literal && igualdad && (otra === "numero" || otra === "codigo"))
          || ([ua, ub].includes("codigo") && [ua, ub].includes("numero"));
        if (!permitida) out.push(`${ua} con ${ub}`);
      }
    }
    if (x.k === "largo" && unidad(x.a) !== "texto") out.push(`caracteres de ${unidad(x.a)}`);
    if (x.k === "dias" && (unidad(x.a) !== "fecha" || unidad(x.b) !== "fecha")) out.push(`días entre ${unidad(x.a)} y ${unidad(x.b)}`);
    Object.values(x).forEach(visitar);
  };
  visitar(ej);
  return out;
}

/** Comparaciones de "la respuesta" con una cifra: `cmp` y `entre` con la respuesta como sujeto y una cifra al otro lado. */
function respuestaConCifra(n: unknown): boolean {
  if (!n || typeof n !== "object") return false;
  if (Array.isArray(n)) return n.some(respuestaConCifra);
  const x = n as Nodo;
  const esResp = (h: Nodo | null | undefined) => h?.k === "resp";
  const esNum = (h: Nodo | null | undefined) => h?.k === "num";
  if (x.k === "cmp" && ((esResp(x.a) && esNum(x.b)) || (esNum(x.a) && esResp(x.b)))) return true;
  if (x.k === "entre" && esResp(x.a) && (esNum(x.lo) || esNum(x.hi))) return true;
  return Object.values(x).some(respuestaConCifra);
}

const ejemploDe = (k: ClavePieza, ctx: ContextoArmador): Nodo | null => {
  const a = AYUDA[k]!;
  const crear = a.ejemplo[ctx.modo] ?? a.ejemplo.restriccion ?? a.ejemplo.calculo;
  return crear!(ctx);
};

describe("ayuda por pieza", () => {
  it("cada pieza de la paleta tiene explicación y un ejemplo completo en el formulario de práctica", () => {
    for (const ctx of contextos) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        const a = AYUDA[k];
        expect(a?.descripcion, k).toBeTruthy();
        const crear = a!.ejemplo[ctx.modo] ?? a!.ejemplo.restriccion ?? a!.ejemplo.calculo;
        const ej = crear!(ctx);
        if (!ej && sinEjemploPermitido(k, ctx)) continue;
        expect(ej, `${k} en ${ctx.actual.nombre}`).not.toBeNull();
        expect(aXlsform(ej, ctx).completa, k).toBe(true);
        expect(leer(ej, ctx), k).not.toContain("…");
      }
    }
  });

  it("en un formulario sin preguntas numéricas cada pieza de ambas paletas tiene un ejemplo completo", () => {
    const ctxs = [minimo("calculo", "calculo_1"), ...restriccionesMin];
    const sinEjemplo: string[] = [];
    for (const ctx of ctxs) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        if (PIDEN_NUMERICA_EN_VUELTA.has(k)) continue;
        const ej = ejemploDe(k, ctx);
        if (!ej && sinEjemploPermitido(k, ctx)) continue;
        if (!ej) { sinEjemplo.push(`${k} en ${ctx.modo} de ${ctx.actual.nombre}`); continue; }
        expect(aXlsform(ej, ctx).completa, k).toBe(true);
        expect(leer(ej, ctx), k).not.toContain("…");
      }
    }
    expect(sinEjemplo).toEqual([]);
  });

  it("con una pregunta numérica en una repetición, la suma, el mayor y el menor entre vueltas tienen ejemplo", () => {
    const edad: PreguntaArmador = { nombre: "edad_m", tipo: "integer", enunciado: "Edad del miembro", repeticion: "miembros" };
    const ctx = minimo("calculo", "calculo_1", [edad]);
    for (const k of PIDEN_NUMERICA_EN_VUELTA) {
      expect(ejemploDe(k, minimo("calculo", "calculo_1")), `${k} sin numérica`).toBeNull();
      const ej = ejemploDe(k, ctx);
      expect(ej, k).not.toBeNull();
      expect(aXlsform(ej, ctx).completa, k).toBe(true);
    }
  });

  it("en Restricciones el ejemplo sigue el tipo: piezas de su paleta y ninguna fecha u hora comparada con una cifra", () => {
    const fuera: string[] = [];
    for (const ctx of [...restriccionesMin, ...contextos.filter((c) => c.modo === "restriccion")]) {
      const paleta = new Set<string>(gruposDePaleta(ctx).flatMap((g) => g.piezas));
      // En opción única el lector abre `. != '0'` como comparación con la respuesta (decisión del lead, punto 4).
      if (ctx.actual.tipo === "select_one") paleta.add("cmp");
      const fecha = ["date", "datetime", "time"].includes(ctx.actual.tipo);
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        if (!AYUDA[k]?.ejemplo.restriccion) continue;
        const ej = ejemploDe(k, ctx);
        if (!ej) continue;
        const ajenas = [...piezasDe(ej)].filter((x) => !paleta.has(x) && x !== "preg" && x !== "resp");
        if (ajenas.length) fuera.push(`${k} en ${ctx.actual.nombre}: usa ${ajenas.join(", ")}`);
        if (fecha && respuestaConCifra(ej)) fuera.push(`${k} en ${ctx.actual.nombre}: ${leer(ej, ctx)}`);
        for (const m of mezclas(ej, ctx)) fuera.push(`${k} en ${ctx.actual.nombre}: ${m} en ${leer(ej, ctx)}`);
      }
    }
    expect(fuera).toEqual([]);
  });

  it("se cumplen todas en fecha, hora, opción múltiple y texto se arma con piezas de su tipo", () => {
    const tipos = (n: string) => [...piezasDe(ejemploDe("y", minimo("restriccion", n)))].sort();
    expect(tipos("fecha")).toEqual(["cmp", "dias", "hoy", "num", "resp", "y"].sort());
    expect(ejemploDe("y", minimo("restriccion", "hora"))).toBeNull();
    expect(tipos("fuentes")).toEqual(["max", "min", "y"]);
    expect(tipos("nombre")).toEqual(["cmp", "largo", "num", "resp", "y"].sort());
  });

  it("el discriminador de unidades se pone rojo con las mezclas", () => {
    const T = minimo("restriccion", "nombre");
    const F = minimo("restriccion", "fecha");
    const H = minimo("restriccion", "hora");
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: "<=", b: { k: "hoy" } }, T)).toEqual(["texto con fecha"]);
    expect(mezclas({ k: "cmp", a: { k: "dias", a: { k: "resp" }, b: { k: "hoy" } }, op: "<=", b: { k: "num", v: 30 } }, T)).toEqual(["días entre texto y fecha"]);
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: ">=", b: { k: "txt", v: "2020-01-01" } }, F)).toHaveLength(1);
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: ">=", b: { k: "txt", v: "08:00" } }, H)).toHaveLength(1);
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: "<=", b: { k: "hoy" } }, F)).toEqual([]);
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: "!=", b: { k: "txt", v: "0" } }, minimo("restriccion", "real"))).toEqual([]);
    expect(mezclas({ k: "cmp", a: { k: "resp" }, op: "<=", b: { k: "anio" } }, T)).toEqual(["texto con numero"]);
  });

  it("en un índice de una dicotomía la afirmativa vale 1 y las demás 0; el orden de la escala solo con tres o más", () => {
    const ctx = minimo("calculo", "calculo_1");
    const sinFechas = { ...ctx, preguntas: ctx.preguntas.filter((p) => !["date", "datetime", "start", "end", "time"].includes(p.tipo)) };
    for (const k of ["promedio", "redondear"] as const) {
      const ej = ejemploDe(k, sinFechas);
      const prom = k === "promedio" ? ej : ej?.a;
      expect(prom?.eq, k).toEqual([{ ops: ["1"], v: 1 }]);
      expect(prom?.resto, k).toBe("cero");
    }
    // La afirmativa se reconoce por rótulo aunque el código no sea 1 y el rótulo sea bilingüe (acnur_pdm).
    const bilingue = { ...sinFechas, opcionesDe: (l: string) => (l === "sino" ? [{ nombre: "no", rotulo: "No No" }, { nombre: "yes", rotulo: "Sí Yes" }] : LISTAS_MIN[l] ?? []) };
    expect(ejemploDe("promedio", bilingue)?.eq).toEqual([{ ops: ["yes"], v: 1 }]);
    // Una dicotomía sin afirmativa reconocible no tiene índice.
    const raro = { ...sinFechas, opcionesDe: (l: string) => (l === "sino" ? [{ nombre: "a", rotulo: "Urbano" }, { nombre: "b", rotulo: "Rural" }] : LISTAS_MIN[l] ?? []) };
    expect(ejemploDe("promedio", raro)).toBeNull();
    // Con una escala de tres o más categorías de fondo, la última vale 2 y la anterior 1 (formulario de práctica).
    const p = ejemploDe("promedio", ctxC());
    expect(p?.eq).toEqual([{ ops: ["5"], v: 2 }, { ops: ["4"], v: 1 }]);
  });

  it("redondear sin preguntas numéricas ni fechas redondea un índice, no un puntaje dividido entre una cifra", () => {
    const ctx = minimo("calculo", "calculo_1");
    const sinFechas = { ...ctx, preguntas: ctx.preguntas.filter((p) => !["date", "datetime", "start", "end", "time"].includes(p.tipo)) };
    const ej = ejemploDe("redondear", sinFechas);
    expect(ej?.a?.k).toBe("promedio");
    expect(aXlsform(ej, sinFechas).completa).toBe(true);
    expect(ejemploDe("redondear", ctxVacio("calculo"))?.a).toEqual({ k: "arit", a: { k: "num", v: 10 }, aop: "div", b: { k: "num", v: 3 } });
  });

  it("ninguna equivalencia de ejemplo da puntaje a una categoría especial (no sabe, no responde)", () => {
    const especiales: string[] = [];
    for (const ctx of [...contextos, minimo("calculo", "calculo_1")]) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        const ej = ejemploDe(k, ctx);
        const visitar = (n: unknown): void => {
          if (!n || typeof n !== "object") return;
          if (Array.isArray(n)) { n.forEach(visitar); return; }
          const x = n as Nodo;
          const p = x.p1 ?? x.ps?.[0];
          const pr = p ? ctx.preguntas.find((q) => q.nombre === p) : undefined;
          const ops = pr?.lista ? ctx.opcionesDe(pr.lista) : [];
          for (const e of x.eq ?? []) {
            for (const c of e.ops) {
              const o = ops.find((y) => y.nombre === c);
              if (/^(98|99|88)$/.test(c) || /no sabe|no responde|no opina/i.test(o?.rotulo ?? "")) especiales.push(`${k}: ${c}`);
            }
          }
          Object.values(x).forEach(visitar);
        };
        visitar(ej);
      }
    }
    expect(especiales).toEqual([]);
  });

  it("la clave de un dato de una tabla externa es un código si el formulario lo tiene, no una pregunta abierta", () => {
    const ej = ejemploDe("tabla", ctxC());
    const clave = ctxC().preguntas.find((p) => p.nombre === ej?.a?.id);
    expect(clave?.tipo).not.toBe("text");
  });

  it("el texto de una opción empareja un código con la lista a la que pertenece, en campos que su control ofrece", () => {
    const ctx = minimo("calculo", "calculo_1");
    const ej = ejemploDe("textoOp", ctx);
    const pc = ctx.preguntas.find((p) => p.nombre === ej?.pc);
    const pm = ctx.preguntas.find((p) => p.nombre === ej?.pm);
    // El control de la lista solo ofrece preguntas de opción múltiple; el del código, cálculos y opción única.
    expect(pm?.tipo).toBe("select_multiple");
    expect(pc?.tipo).toBe("select_one");
    expect(pc?.lista).toBe(pm?.lista);
    expect(leer(ej, ctx)).toBe('el texto de la opción que guarda la pregunta "fuente_principal" entre las opciones de la pregunta "fuentes"');
    // Sin una opción única de la misma lista que una múltiple (el formulario de práctica), no hay ejemplo.
    expect(ejemploDe("textoOp", ctxC())).toBeNull();
  });

  it("cuántos caracteres tiene se ofrece en Restricciones solo en texto, y ahí tiene ejemplo", () => {
    for (const n of ["nota", "pago_agua", "fecha_nac", "servicios", "prio_2"]) {
      expect(gruposDePaleta(ctxR(n)).flatMap((g) => g.piezas), n).not.toContain("largo");
    }
    expect(ejemploDe("largo", ctxR("afiliacion"))).not.toBeNull();
    expect(gruposDePaleta(ctxC()).flatMap((g) => g.piezas)).toContain("largo");
  });

  it("las piezas de decidir y operar tienen ejemplo aunque el formulario esté vacío", () => {
    const vacio = ctxVacio("calculo");
    const claves: ClavePieza[] = ["si", "cmp", "o", "y", "no", "sumaDe", "promedioDe", "arit", "redondear", "entero",
      "num", "txt", "hoy", "ahora", "unaVez", "azar", "fechaComo", "uuid", "vuelta", "tabla", "unir"];
    for (const k of claves) {
      const ej = ejemploDe(k, vacio);
      expect(ej, k).not.toBeNull();
      expect(aXlsform(ej, vacio).completa, k).toBe(true);
    }
    expect(ejemploDe("y", ctxVacio("restriccion")), "y en restricción").not.toBeNull();
  });

  it("en un ejemplo con equivalencias cada fila toma categorías distintas", () => {
    const ctxs = [...contextos, minimo("calculo", "calculo_1")];
    const repetidas: string[] = [];
    for (const ctx of ctxs) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas)) {
        const ej = AYUDA[k]?.ejemplo[ctx.modo]?.(ctx);
        const filas = (ej?.eq ?? []).map((e) => e.ops);
        const vistas = filas.flat();
        if (new Set(vistas).size !== vistas.length) repetidas.push(`${k}: ${JSON.stringify(filas)}`);
      }
    }
    expect(repetidas).toEqual([]);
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

describe("el puntaje de una categoría solo sale de una lista con orden o de una dicotomía", () => {
  // Formulario de práctica reducido a ciertas preguntas, con su lista de opciones.
  const solo = (nombres: string[]): ContextoArmador => {
    const c = ctxC();
    return { ...c, preguntas: nombres.map((n) => c.preguntas.find((p) => p.nombre === n)!) };
  };
  // Listas sin orden: respuestas de conocimiento, prioridades y parentesco.
  const NOMINALES = ["conoc_1", "conoc_2", "prio_1", "prio_2", "prio_3", "parentesco"];
  /** Preguntas que reciben un puntaje (una fila de equivalencia) en un ejemplo. */
  const puntuadas = (n: unknown, acc: string[] = []): string[] => {
    if (!n || typeof n !== "object") return acc;
    if (Array.isArray(n)) { n.forEach((x) => puntuadas(x, acc)); return acc; }
    const x = n as Nodo;
    if (x.eq?.length) acc.push(...(x.p1 ? [x.p1] : x.ps ?? []));
    Object.values(x).forEach((v) => puntuadas(v, acc));
    return acc;
  };

  it("lo que equivale una respuesta toma la escala de acuerdo, no la primera pregunta de opciones", () => {
    const ej = ejemploDe("equivale", ctxC());
    expect(ej?.p1).toBe("conf_1");
    expect(ej?.eq).toEqual([{ ops: ["5", "4"], v: 1 }, { ops: ["1", "2"], v: -1 }]);
  });

  it("sin escala, una dicotomía: la afirmativa vale 1 y la otra 0", () => {
    expect(ejemploDe("equivale", solo([...NOMINALES, "prob_1"]))).toEqual({ k: "equivale", p1: "prob_1", eq: [{ ops: ["1"], v: 1 }], resto: "cero" });
  });

  it("con solo listas sin orden no hay ejemplo de puntaje, ni dentro de una suma, un promedio o una operación", () => {
    const ctx = solo(NOMINALES);
    expect(ejemploDe("equivale", ctx)).toBeNull();
    expect(ejemploDe("promedio", ctx)).toBeNull();
    for (const k of ["sumaDe", "promedioDe", "arit", "redondear"] as const) expect(puntuadas(ejemploDe(k, ctx)), k).toEqual([]);
  });

  it("ningún ejemplo de la paleta de cálculos da más puntaje a una categoría de una lista sin orden", () => {
    // "La suma con equivalencias" puede contar una categoría de una lista sin orden (cuántas veces se eligió
    // Seguridad entre las prioridades): ahí la categoría vale 1 y las demás 0, sin orden supuesto.
    for (const ctx of [ctxC(), solo([...NOMINALES, "conf_1", "conf_2", "prob_1", "prob_2"])]) {
      for (const k of gruposDePaleta(ctx).flatMap((g) => g.piezas).filter((k) => k !== "sumaP")) {
        const malas = puntuadas(ejemploDe(k, ctx)).filter((p) => NOMINALES.includes(p));
        expect(malas, k).toEqual([]);
      }
    }
  });
});
