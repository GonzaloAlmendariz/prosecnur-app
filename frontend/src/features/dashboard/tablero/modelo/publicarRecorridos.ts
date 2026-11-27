/**
 * Qué recorridos viajan con el tablero publicado (ítem 14 del checklist de 2026-11-26). Cada recorrido lleva
 * `publicar`; el interruptor general "Incluir recorridos" no es un dato propio: está encendido si alguno viaja, y
 * moverlo enciende o apaga todos. En R, `.tablero_documento_a_publicar` deja fuera del paquete los demás.
 *
 * Archivo puro: sin React.
 */

import type { Tablero } from "./tipos";

/** ¿Viaja algún recorrido con el tablero? */
export function incluyeRecorridos(t: Pick<Tablero, "recorridos">): boolean {
  return t.recorridos.some((r) => r.publicar);
}

/** Publica o no un recorrido con el tablero. Sin cambio devuelve el mismo documento. */
export function publicarRecorrido(t: Tablero, id: string, publicar: boolean): Tablero {
  const r = t.recorridos.find((x) => x.id === id);
  if (!r || r.publicar === publicar) return t;
  return { ...t, recorridos: t.recorridos.map((x) => (x.id === id ? { ...x, publicar } : x)) };
}

/** Publica o no todos los recorridos (el interruptor general). Sin cambio devuelve el mismo documento. */
export function publicarTodosLosRecorridos(t: Tablero, publicar: boolean): Tablero {
  if (t.recorridos.every((r) => r.publicar === publicar)) return t;
  return { ...t, recorridos: t.recorridos.map((r) => (r.publicar === publicar ? r : { ...r, publicar })) };
}
