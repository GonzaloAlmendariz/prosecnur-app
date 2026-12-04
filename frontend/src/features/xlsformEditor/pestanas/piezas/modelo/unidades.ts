// =============================================================================
// piezas/modelo/unidades.ts — comparaciones de orden contra un texto
// =============================================================================
// En XPath 1.0, "es mayor que", "es menor que" y "está entre" convierten los dos lados en número. Un texto que no es
// una cifra da NaN y la regla rechaza toda respuesta. Es la misma decisión que deja fuera "un texto" de la paleta de
// una fecha o una hora (`gruposDePaleta`), extendida a dos casos que la paleta no puede impedir:
// - un texto fijo en una comparación de orden, en cualquier tipo;
// - la respuesta de una pregunta de texto en una comparación de orden: ahí se compara cuántos caracteres tiene.
// La igualdad ("es igual a", "es distinta de") no convierte: comparar un texto con otro valor es válido.
// =============================================================================

import type { ContextoArmador, Nodo } from "../tipos";

const ORDEN = new Set(["<", "<=", ">", ">="]);

function esTexto(n: Nodo, ctx: ContextoArmador): boolean {
  if (n.k === "txt") return true;
  return n.k === "resp" && ctx.modo === "restriccion" && ctx.actual.tipo === "text";
}

function esNodo(x: unknown): x is Nodo {
  return !!x && typeof x === "object" && !Array.isArray(x) && typeof (x as { k?: unknown }).k === "string";
}

/** Pares (sujeto, otro lado) de una comparación de orden, con los dos lados puestos. */
function paresDeOrden(n: Nodo): [Nodo, Nodo][] {
  const par = (a: Nodo | null | undefined, b: Nodo | null | undefined): [Nodo, Nodo][] => (a && b ? [[a, b]] : []);
  if (n.k === "entre") return [...par(n.a, n.lo), ...par(n.a, n.hi)];
  if (n.k === "cmp" && ORDEN.has(n.op ?? "")) return par(n.a, n.b);
  return [];
}

/**
 * Cuántos pares de una comparación de orden tienen un texto a un lado, en todo el árbol. Se cuenta por par para que
 * poner el segundo extremo de "está entre" también cuente.
 */
export function ordenContraTexto(raiz: Nodo | null | undefined, ctx: ContextoArmador): number {
  let total = 0;
  const visitar = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(visitar);
    if (!x || typeof x !== "object") return;
    if (esNodo(x)) total += paresDeOrden(x).filter(([a, b]) => esTexto(a, ctx) || esTexto(b, ctx)).length;
    Object.values(x).forEach(visitar);
  };
  visitar(raiz);
  return total;
}
