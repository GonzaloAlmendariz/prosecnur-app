/**
 * Una fila de cifras que el motor no puede calcular entera (`errores_por_bloque`): la causa nombra la pregunta y la
 * medida que fallan (`details.variable`, `details.medida`), y las demás cifras se pueden pedir sin esas. Así la fila
 * dibuja lo que sí se calcula y marca solo la cifra que falla, con su causa.
 *
 * Puro: lo prueba `cifrasQueFallan.test.ts`.
 */

import type { Bloque } from "../modelo/tipos";

function detallesDe(error: unknown): Record<string, unknown> {
  if (typeof error !== "object" || error === null) return {};
  const e = error as { detalles?: unknown; details?: unknown };
  const d = e.detalles ?? e.details;
  return typeof d === "object" && d !== null && !Array.isArray(d) ? (d as Record<string, unknown>) : {};
}

/**
 * Ids de los ítems de la fila a los que apunta la causa del motor. Vacío si el bloque no es una fila, si la causa no
 * nombra la pregunta o si no apunta a ninguno; todos, si apunta a todos (entonces no hay nada que dibujar aparte).
 */
export function cifrasQueFallan(bloque: Bloque, error: unknown): string[] {
  const items = bloque.consulta?.items ?? [];
  if (!items.length) return [];
  const d = detallesDe(error);
  const variable = typeof d.variable === "string" ? d.variable : null;
  if (!variable) return [];
  const medida = typeof d.medida === "string" ? d.medida : null;
  return items.filter((it) => it.variables[0] === variable && (!medida || it.medida === medida)).map((it) => it.id);
}

/** La fila sin las cifras que fallan, para pedir las demás. `null` si no queda ninguna o no falta ninguna. */
export function filaSinLasQueFallan(bloque: Bloque, fallan: readonly string[]): Bloque | null {
  const consulta = bloque.consulta;
  if (!consulta || !fallan.length) return null;
  const quedan = consulta.items.filter((it) => !fallan.includes(it.id));
  if (!quedan.length || quedan.length === consulta.items.length) return null;
  return { ...bloque, consulta: { ...consulta, items: quedan } };
}
