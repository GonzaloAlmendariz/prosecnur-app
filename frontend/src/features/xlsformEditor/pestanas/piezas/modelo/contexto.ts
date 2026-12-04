// =============================================================================
// piezas/modelo/contexto.ts — lo que el modelo consulta del formulario
// =============================================================================
// El prototipo leía datos globales (PREG, REPS); aquí todo sale del `ContextoArmador` que llega por parámetro.
// =============================================================================

import type { ContextoArmador, Nodo, OpcionPregunta, PreguntaArmador } from "../tipos";

export function preguntaDe(ctx: ContextoArmador, nombre: string | null | undefined): PreguntaArmador | null {
  if (!nombre) return null;
  if (ctx.actual.nombre === nombre) return ctx.actual;
  return ctx.preguntas.find((p) => p.nombre === nombre) ?? null;
}

/** Repetición a la que pertenece una pregunta. */
export function repeticionDe(ctx: ContextoArmador, nombre: string | null | undefined): string | null {
  return preguntaDe(ctx, nombre)?.repeticion ?? null;
}

export function opcionesDePregunta(ctx: ContextoArmador, p: PreguntaArmador | null): OpcionPregunta[] {
  return p?.lista ? ctx.opcionesDe(p.lista) : [];
}

/** Opciones que ofrece una pieza: las de su pregunta (`p1` o la primera de `ps`) o, en una restricción, las propias. */
export function opcionesDeNodo(n: Nodo, ctx: ContextoArmador): OpcionPregunta[] {
  const nombre = n.p1 ?? n.ps?.[0];
  if (nombre) return opcionesDePregunta(ctx, preguntaDe(ctx, nombre));
  if (ctx.modo === "restriccion" && (n.k === "sola" || n.k === "incluye")) return opcionesDePregunta(ctx, ctx.actual);
  return [];
}

/** Tope de una cita de enunciado en la lectura en llano; el lienzo muestra el enunciado completo. */
const TOPE_CITA = 90;

/** Texto en una sola línea: sin saltos ni espacios dobles y los puntos suspensivos seguidos ("PUCP...\n\n... en") como unos. */
function limpiar(texto: string): string {
  return texto
    .replace(/\s+/g, " ")
    .replace(/(\.{3}|…)(?:\s*(?:\.{3}|…))+/g, "$1")
    .trim();
}

const COLGANTE = /[\s,;:.…¿¡(-]+$/;
const ENLACE_FINAL = /\s(?:y|e|o|u|a|de|del|la|el|los|las|en|que|con|por|para|al)$/i;

/** Comilla interna que quedó abierta en `base`: su posición, o -1. Cuenta las rectas y las tipográficas. */
function comillaAbierta(base: string): number {
  const rectas = [...base.matchAll(/"/g)].map((m) => m.index ?? 0);
  if (rectas.length % 2 === 1) return rectas[rectas.length - 1] ?? -1;
  const abre = base.lastIndexOf("“");
  return abre > base.lastIndexOf("”") ? abre : -1;
}

/**
 * Texto en una sola línea para citarlo dentro de una frase y, si pasa del tope, recortado por palabra con "…". Un
 * recorte no deja una comilla interna abierta: llega hasta la que la cierra si está cerca o corta antes de abrirla.
 */
export function enUnaLinea(texto: string, tope = TOPE_CITA): string {
  const limpio = limpiar(texto);
  if (limpio.length <= tope) return limpio;
  const corte = limpio.slice(0, tope + 1);
  const hasta = corte.lastIndexOf(" ");
  let base = (hasta > tope / 2 ? corte.slice(0, hasta) : limpio.slice(0, tope)).replace(COLGANTE, "");
  const abierta = comillaAbierta(base);
  if (abierta >= 0) {
    const cierre = limpio.slice(abierta + 1).search(/["”]/);
    const fin = cierre >= 0 ? abierta + 1 + cierre + 1 : -1;
    if (fin > 0 && fin <= tope * 2) {
      if (fin >= limpio.length) return limpio;
      base = limpio.slice(0, fin);
    } else {
      base = limpio.slice(0, abierta).replace(COLGANTE, "");
    }
  }
  // Sin una palabra de enlace colgando antes del recorte ("frases o…").
  while (abierta < 0 && ENLACE_FINAL.test(base)) base = base.replace(/\s\S+$/, "").replace(COLGANTE, "");
  return `${base}…`;
}

/** Una pregunta o un cálculo sin enunciado propio: el contexto le pone su nombre como enunciado. */
function sinEnunciado(p: PreguntaArmador): boolean {
  return p.enunciado.trim() === "" || p.enunciado === p.nombre;
}

// Enunciados que el recorte volvería iguales siendo distintos, por formulario: esos se citan enteros.
const choquesPorContexto = new WeakMap<ContextoArmador, Set<string>>();
function choques(ctx: ContextoArmador): Set<string> {
  const hecho = choquesPorContexto.get(ctx);
  if (hecho) return hecho;
  const porRecorte = new Map<string, Set<string>>();
  for (const p of [ctx.actual, ...ctx.preguntas]) {
    const limpio = limpiar(p.enunciado);
    const recortado = enUnaLinea(limpio);
    if (recortado === limpio) continue;
    porRecorte.set(recortado, (porRecorte.get(recortado) ?? new Set<string>()).add(limpio));
  }
  const enteros = new Set<string>();
  for (const textos of porRecorte.values()) if (textos.size > 1) textos.forEach((t) => enteros.add(t));
  choquesPorContexto.set(ctx, enteros);
  return enteros;
}

/**
 * Enunciado entre comillas y en una línea. Un cálculo sin enunciado propio se cita "el cálculo "nombre"" (una pregunta
 * sin enunciado, "la pregunta "nombre""), para que no se confunda con un texto fijo; si no existe, su nombre entre
 * comillas.
 */
export function citar(ctx: ContextoArmador, nombre: string | null | undefined): string {
  if (!nombre) return "…";
  const p = preguntaDe(ctx, nombre);
  if (!p) return `"${nombre}"`;
  if (sinEnunciado(p)) return `${p.tipo === "calculate" ? "el cálculo" : "la pregunta"} "${p.nombre}"`;
  const limpio = limpiar(p.enunciado);
  return `"${choques(ctx).has(limpio) ? limpio : enUnaLinea(limpio)}"`;
}

/** Varias preguntas: si todas son cálculos sin enunciado, "los cálculos "a" y "b""; si no, cada una citada. */
export function citarVarias(ctx: ContextoArmador, nombres: string[]): string {
  const ps = nombres.map((n) => preguntaDe(ctx, n));
  if (nombres.length > 1 && ps.every((p) => p && p.tipo === "calculate" && sinEnunciado(p))) {
    return `los cálculos ${enLista(nombres.map((n) => `"${n}"`))}`;
  }
  return enLista(nombres.map((n) => citar(ctx, n)));
}

/** Rótulo de una opción entre comillas y en una línea, entero: dos opciones nunca se recortan a lo mismo. */
export function citarRotulo(rotulo: string): string {
  return `"${limpiar(rotulo)}"`;
}

/** Conjunción ante la palabra que sigue: "e" ante i o hi ("e incluye"), "u" ante o u ho ("u otro"). */
export function conjuncion(con: string, siguiente: string): string {
  const s = siguiente.toLowerCase();
  if (con === "y" && /^h?[ií]/.test(s) && !/^h?i[aeoáéó]/.test(s)) return "e";
  if (con === "o" && /^h?[oó]/.test(s)) return "u";
  return con;
}

/** "a", "a y b", "a, b y c". */
export function enLista(xs: string[], con = "y"): string {
  if (xs.length < 2) return xs.join("");
  const ultimo = xs[xs.length - 1] ?? "";
  return `${xs.slice(0, -1).join(", ")} ${conjuncion(con, ultimo)} ${ultimo}`;
}
