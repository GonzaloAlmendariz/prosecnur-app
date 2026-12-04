// =============================================================================
// piezas/modelo/unidades.ts — comparaciones que mezclan unidades
// =============================================================================
// Dos casos que la paleta no puede impedir, porque el otro lado de una comparación se elige o se cambia después:
// - Texto en un orden. En XPath 1.0, "es mayor que", "es menor que" y "está entre" convierten los dos lados en
//   número: un texto que no es una cifra da NaN y la regla rechaza toda respuesta. Cuenta un texto fijo, en cualquier
//   tipo, y la respuesta de una pregunta de texto (ahí se compara cuántos caracteres tiene). Es la misma decisión que
//   deja fuera "un texto" de la paleta de una fecha, una hora o un número (`gruposDePaleta`). La igualdad no
//   convierte: comparar un texto con otro valor por igual o distinto es válido.
// - Una hora ordenada contra lo que no es una hora. "Es mayor que", "es menor que" y "está entre" con una hora a un
//   lado solo valen con otra hora al otro: la respuesta de una pregunta de hora u otra pregunta de hora ("la hora de
//   fin es posterior a la de inicio", `. > ${hora_ini}`). No hay pieza para escribir una hora fija, y una cifra o un
//   texto no son una hora. La igualdad no se revisa: `${hora_ini} = ''` dice que la hora está vacía, y XLSForm
//   acepta `. = 8` aunque no sea útil.
// =============================================================================

import type { ContextoArmador, Nodo } from "../tipos";
import { preguntaDe } from "./contexto";

const ORDEN = new Set(["<", "<=", ">", ">="]);

export type FallaUnidad = "texto" | "hora";

function esTexto(n: Nodo, ctx: ContextoArmador): boolean {
  if (n.k === "txt") return true;
  return n.k === "resp" && ctx.modo === "restriccion" && ctx.actual.tipo === "text";
}

/** Valor que es una hora: la respuesta de una restricción de una pregunta de hora u otra pregunta de hora. */
export function esHora(n: Nodo, ctx: ContextoArmador): boolean {
  if (n.k === "resp") return ctx.modo === "restriccion" && ctx.actual.tipo === "time";
  if (n.k === "preg") return preguntaDe(ctx, n.id)?.tipo === "time";
  return false;
}

function esNodo(x: unknown): x is Nodo {
  return !!x && typeof x === "object" && !Array.isArray(x) && typeof (x as { k?: unknown }).k === "string";
}

/** Pares (sujeto, otro lado) de una comparación, con los dos lados puestos, y si la comparación es de orden. */
function pares(n: Nodo): { a: Nodo; b: Nodo; orden: boolean }[] {
  const par = (a: Nodo | null | undefined, b: Nodo | null | undefined, orden: boolean) => (a && b ? [{ a, b, orden }] : []);
  if (n.k === "entre") return [...par(n.a, n.lo, true), ...par(n.a, n.hi, true)];
  if (n.k === "cmp") return par(n.a, n.b, ORDEN.has(n.op ?? ""));
  return [];
}

function fallaDe(p: { a: Nodo; b: Nodo; orden: boolean }, ctx: ContextoArmador): FallaUnidad | null {
  if (p.orden && (esTexto(p.a, ctx) || esTexto(p.b, ctx))) return "texto";
  if (p.orden && esHora(p.a, ctx) !== esHora(p.b, ctx)) return "hora";
  return null;
}

/**
 * Pares de comparación que mezclan unidades, por falla, en todo el árbol. Se cuenta por par para que poner el segundo
 * extremo de "está entre" también cuente.
 */
export function fallasDeUnidad(raiz: Nodo | null | undefined, ctx: ContextoArmador): Record<FallaUnidad, number> {
  const total: Record<FallaUnidad, number> = { texto: 0, hora: 0 };
  const visitar = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(visitar);
    if (!x || typeof x !== "object") return;
    if (esNodo(x)) for (const p of pares(x)) { const f = fallaDe(p, ctx); if (f) total[f] += 1; }
    Object.values(x).forEach(visitar);
  };
  visitar(raiz);
  return total;
}

/** Pares de una comparación de orden con un texto a un lado. */
export function ordenContraTexto(raiz: Nodo | null | undefined, ctx: ContextoArmador): number {
  return fallasDeUnidad(raiz, ctx).texto;
}
