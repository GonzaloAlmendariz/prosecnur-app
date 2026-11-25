/**
 * Una sola forma de escribir el porcentaje publicado de una celda en todos los
 * bloques (QA E3, G9: la misma opción en cero salía "0.0 %" en la Dona y
 * "0 casos" en las Barras). Una celda publicable se escribe con su porcentaje,
 * también en cero ("0.0 %"); sin cifra no se escribe nada aquí (la causa la
 * pone cada bloque). Los conteos de una base de 5 a 29 son otra cosa y se
 * escriben como casos.
 *
 * Archivo puro: sin React. No calcula nada.
 */

import { formatoPorcentaje } from "../modelo/formato";
import type { Celda } from "../modelo/tipos";

export function porcentajeDeCelda(c: Celda, decimales: number): string {
  return c.estado === "publicable" && c.valor !== null ? formatoPorcentaje(c.valor, decimales) : "";
}

/**
 * ¿La celda publicada tiene respuestas? Con sus casos (`n`), si R los manda; si
 * no (modo aviso sin `mostrar_casos`, sección 11), por su porcentaje. Ninguna
 * vista supone que `n` existe.
 */
export function conRespuestas(c: Celda): boolean {
  if (c.estado !== "publicable") return false;
  return c.n !== null ? c.n > 0 : (c.valor ?? 0) > 0;
}

/**
 * Peso de una celda publicada para elegir la mayor: su valor publicado, el que se dibuja (el porcentaje, ponderado si
 * el estudio pondera). Los casos sin ponderar no deciden: con ponderación darían otra opción según viajen o no
 * (revisión de contratos, K3).
 */
export function pesoDeCelda(c: Celda): number {
  return c.valor ?? 0;
}
