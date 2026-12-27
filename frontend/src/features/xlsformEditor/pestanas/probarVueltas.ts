// Probar una regla o una fórmula que mira las vueltas de una repetición (H2 y H5, 2026-12-08): `count(…[filtro])`,
// `sum(…[filtro]/campo)`, `max`, `min` y `…[filtro]/campo`, en la forma que escriben los bloques o la relativa que se
// escribe a mano. Cada vuelta es un juego de respuestas; el filtro se evalúa vuelta por vuelta con el evaluador de la
// app y el resultado entra como un número (o un texto) en la expresión, que se evalúa después como cualquier otra.
// Puro, con tests.

import type { Expr } from "../logic/ast";
import { RESPUESTA_ACTUAL, UnsupportedExpressionError, evaluateExpr, type SimAnswers } from "../logic/evaluate";
import { parseExpressionLectura } from "../logic/parse";
import { absolutizarRutas, filtroComoCondicion, rutaFiltrada } from "../reglas/motor/rutas";

export type Vuelta = Record<string, string>;
export type ResultadoVueltas = "acepta" | "rechaza" | "no-evaluable";

/** Árbol de una expresión con las rutas relativas leídas como absolutas; null si no se deja leer. */
function arbol(expresion: string): Expr | null {
  const e = parseExpressionLectura(absolutizarRutas(expresion.trim()));
  return e && e.kind !== "raw" ? e : null;
}

function visitar(e: Expr, f: (x: Expr, enFiltro: boolean) => void, enFiltro = false): void {
  f(e, enFiltro);
  switch (e.kind) {
    case "call": {
      const filtro = e.name === "@ruta" && e.args.length === 3;
      e.args.forEach((a, i) => visitar(a, f, enFiltro || (filtro && i === 1)));
      return;
    }
    case "compare": visitar(e.left, f, enFiltro); visitar(e.right, f, enFiltro); return;
    case "logical": e.operands.forEach((o) => visitar(o, f, enFiltro)); return;
    case "not": visitar(e.operand, f, enFiltro); return;
    default: return;
  }
}

/** Repeticiones cuyas vueltas mira la expresión con un filtro, en orden y sin repetir. */
export function repeticionesFiltradas(expresion: string): string[] {
  const e = arbol(expresion);
  const out: string[] = [];
  if (e) visitar(e, (x) => { const r = rutaFiltrada(x); if (r && !out.includes(r.repeticion)) out.push(r.repeticion); });
  return out;
}

/** Preguntas que se miran en cada vuelta: las del filtro (sin `${}` o con él) y la del final de la ruta. */
export function camposDeVuelta(expresion: string): string[] {
  const e = arbol(expresion);
  const out: string[] = [];
  const add = (n: string) => { if (!out.includes(n)) out.push(n); };
  if (!e) return out;
  visitar(e, (x, enFiltro) => {
    const r = rutaFiltrada(x);
    if (r?.campo) add(r.campo);
    if (!enFiltro) return;
    if (x.kind === "ref") add(x.name);
    if (x.kind === "call" && x.name === "@campo" && x.args[0]?.kind === "literal" && typeof x.args[0].value === "string") add(x.args[0].value);
  });
  return out;
}

/**
 * Lo que lee una expresión: cada `${x}` y cada pregunta nombrada en el filtro o al final de una ruta de repetición, en
 * orden de aparición y sin repetir. Una ruta escrita por los bloques no lleva `${}`: sin esto, "Probar con respuestas"
 * decía que la fórmula no lee ninguna respuesta.
 */
export function lecturasDe(expresion: string): string[] {
  const out: string[] = [];
  const add = (n: string) => { if (!out.includes(n)) out.push(n); };
  // Los `${x}` primero, también los que van dentro de un texto (jr:choice-name); después, los de las rutas.
  for (const m of expresion.matchAll(/\$\{([^}\s]+)\}/g)) add(m[1]!);
  const e = arbol(expresion);
  if (!e) return out;
  const deVuelta = new Set(camposDeVuelta(expresion));
  visitar(e, (x) => {
    if (x.kind === "ref") add(x.name);
    else if (x.kind === "call" && x.name === "@campo" && x.args[0]?.kind === "literal" && typeof x.args[0].value === "string" && deVuelta.has(x.args[0].value)) add(x.args[0].value);
    else { const r = rutaFiltrada(x); if (r?.campo) add(r.campo); }
  });
  return out;
}

const esVerdad = (v: string | number | boolean) => (typeof v === "boolean" ? v : typeof v === "number" ? v !== 0 && !Number.isNaN(v) : v.length > 0);

/** Las vueltas que cumplen el filtro. Una vuelta sin una respuesta la tiene vacía, como en el teléfono. */
function cumplen(filtro: Expr, vueltas: readonly Vuelta[]): Vuelta[] {
  const c = filtroComoCondicion(filtro);
  return vueltas.filter((v) => esVerdad(evaluateExpr(c, v)));
}

const numero = (s: string | undefined) => {
  const n = Number((s ?? "").trim());
  return (s ?? "").trim() !== "" && Number.isFinite(n) ? n : null;
};

/** `current()` dentro de un filtro es la respuesta que se valida, no un dato de la vuelta que se mira. */
function conRespuestaActual(e: Expr, actual: string | null): Expr {
  if (actual === null) return e;
  switch (e.kind) {
    case "call":
      if (e.name === "current" && !e.args.length) return { kind: "literal", value: actual };
      return { ...e, args: e.args.map((a) => conRespuestaActual(a, actual)) };
    case "compare": return { ...e, left: conRespuestaActual(e.left, actual), right: conRespuestaActual(e.right, actual) };
    case "logical": return { ...e, operands: e.operands.map((o) => conRespuestaActual(o, actual)) };
    case "not": return { ...e, operand: conRespuestaActual(e.operand, actual) };
    default: return e;
  }
}

/** La expresión con cada parte de repetición filtrada cambiada por su valor sobre las vueltas dadas. */
function sustituir(e: Expr, vueltas: readonly Vuelta[]): Expr {
  if (e.kind === "call") {
    const unaRuta = e.args.length === 1 ? rutaFiltrada(e.args[0]) : null;
    if (e.name === "count" && unaRuta && unaRuta.campo === null) {
      return { kind: "literal", value: cumplen(unaRuta.filtro, vueltas).length };
    }
    if ((e.name === "sum" || e.name === "max" || e.name === "min") && unaRuta?.campo) {
      const campo = unaRuta.campo;
      const ns = cumplen(unaRuta.filtro, vueltas).map((v) => numero(v[campo])).filter((n): n is number => n !== null);
      if (e.name === "sum") return { kind: "literal", value: ns.reduce((a, b) => a + b, 0) };
      // Sin ninguna vuelta que cumpla, max y min no tienen valor: queda vacío, como en el teléfono.
      if (!ns.length) return { kind: "literal", value: "" };
      return { kind: "literal", value: e.name === "max" ? Math.max(...ns) : Math.min(...ns) };
    }
    const sola = rutaFiltrada(e);
    if (sola?.campo) {
      // Un dato de la vuelta que cumple: el de la primera, como lee el teléfono un camino con varias.
      return { kind: "literal", value: cumplen(sola.filtro, vueltas)[0]?.[sola.campo] ?? "" };
    }
    if (e.name === "@ruta") throw new UnsupportedExpressionError("ruta sin filtro");
    return { ...e, args: e.args.map((a) => sustituir(a, vueltas)) };
  }
  if (e.kind === "compare") return { ...e, left: sustituir(e.left, vueltas), right: sustituir(e.right, vueltas) };
  if (e.kind === "logical") return { ...e, operands: e.operands.map((o) => sustituir(o, vueltas)) };
  if (e.kind === "not") return { ...e, operand: sustituir(e.operand, vueltas) };
  return e;
}

/** Valor de una fórmula con partes de repetición sobre estas vueltas; null si no se puede evaluar aquí. */
export function evaluarConVueltas(expresion: string, respuestas: SimAnswers, vueltas: readonly Vuelta[]): string | number | boolean | null {
  const e = arbol(expresion);
  if (!e) return null;
  try {
    const actual = respuestas[RESPUESTA_ACTUAL];
    return evaluateExpr(sustituir(conRespuestaActual(e, typeof actual === "string" ? actual : null), vueltas), respuestas);
  } catch (x) {
    if (x instanceof UnsupportedExpressionError) return null;
    throw x;
  }
}

/**
 * Una restricción que mira las vueltas de la repetición de su pregunta ("como máximo 1 vuelta cumple que…"): la vuelta
 * que se responde tiene el valor que se prueba y las demás respuestas de esa vuelta; las otras vueltas, las suyas.
 */
export function evaluarRestriccionConVueltas(
  expresion: string, valor: string, propio: string, respuestas: Readonly<Record<string, string>>, otras: readonly Vuelta[],
): ResultadoVueltas {
  const esta: Vuelta = { ...respuestas, [propio]: valor };
  const r = evaluarConVueltas(expresion, { ...respuestas, [propio]: valor, [RESPUESTA_ACTUAL]: valor }, [esta, ...otras]);
  if (r === null) return "no-evaluable";
  return esVerdad(r) ? "acepta" : "rechaza";
}
