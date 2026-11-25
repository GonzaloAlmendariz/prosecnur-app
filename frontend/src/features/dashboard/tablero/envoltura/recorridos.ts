/**
 * Lo que la envoltura del tablero dice de sus recorridos, igual en la Vista previa de la app y en el tablero
 * publicado: cuáles se ofrecen, con qué nombre y cuántas escenas tienen.
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components`.
 */

import type { Recorrido, Tablero } from "../modelo/tipos";

/** Los recorridos que se ofrecen al lector: los que tienen al menos una escena. */
export function recorridosConEscenas(tablero: Pick<Tablero, "recorridos">): Recorrido[] {
  return tablero.recorridos.filter((r) => r.pasos.length > 0);
}

/** "1 escena", "26 escenas". */
export function textoDeEscenas(n: number): string {
  return `${n} ${n === 1 ? "escena" : "escenas"}`;
}

/** Nombre del recorrido para el lector. */
export function nombreDelRecorrido(r: Pick<Recorrido, "nombre">): string {
  return r.nombre.trim() || "Recorrido sin nombre";
}

/** Índice de la pestaña a la que lleva una tecla, o `null` si la tecla no mueve. */
export function destinoDeTecla(tecla: string, actual: number, total: number): number | null {
  if (total < 1) return null;
  if (tecla === "ArrowRight") return (actual + 1) % total;
  if (tecla === "ArrowLeft") return (actual - 1 + total) % total;
  if (tecla === "Home") return 0;
  if (tecla === "End") return total - 1;
  return null;
}
