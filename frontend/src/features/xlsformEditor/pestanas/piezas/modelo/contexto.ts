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

/** Enunciado entre comillas; si la pregunta no existe, su nombre tal cual. */
export function citar(ctx: ContextoArmador, nombre: string | null | undefined): string {
  if (!nombre) return "…";
  const p = preguntaDe(ctx, nombre);
  return p ? `"${p.enunciado}"` : nombre;
}

/** "a", "a y b", "a, b y c". */
export function enLista(xs: string[], con = "y"): string {
  if (xs.length < 2) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} ${con} ${xs[xs.length - 1]}`;
}
