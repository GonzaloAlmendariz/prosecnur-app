/**
 * Rejilla del tablero: 12 columnas en escritorio, 6 en tableta y 1 en teléfono
 * (ADR 0151 §1; prototipo aprobado, `tmp/revamp-dashboard/js/modelo.js`).
 *
 * Las posiciones son las del documento (`posicion {col, fila, ancho, alto}`,
 * desde 0, en celdas). Ninguna función muta lo que recibe: devuelven copias con
 * la posición nueva, en el mismo orden de entrada.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ColumnasDeRejilla } from "./contratoVista";
import type { Posicion } from "./tipos";

/** Alto de una fila y separación entre celdas, en píxeles (prototipo, `TB.REJILLA`). */
export const REJILLA = { fila: 36, separacion: 12 } as const;

/** Lo mínimo que la rejilla necesita de un bloque. */
export type ConPosicion = { id: string; posicion: Posicion };

/** ¿Dos posiciones comparten al menos una celda? */
export function choca(a: Posicion, b: Posicion): boolean {
  return a.col < b.col + b.ancho && b.col < a.col + a.ancho && a.fila < b.fila + b.alto && b.fila < a.fila + a.alto;
}

/** Fila siguiente a la última ocupada: el alto de la página en filas. */
export function filasOcupadas(bloques: readonly ConPosicion[]): number {
  return bloques.reduce((m, b) => Math.max(m, b.posicion.fila + b.posicion.alto), 0);
}

/** Columnas según el ancho disponible en píxeles (prototipo, `anchoEfectivo`). */
export function columnasPorAncho(px: number): ColumnasDeRejilla {
  if (px < 560) return 1;
  if (px < 860) return 6;
  return 12;
}

/** Alto en píxeles de un bloque de `alto` filas. */
export function altoEnPixeles(alto: number): number {
  const filas = Math.max(1, Math.round(alto));
  return filas * REJILLA.fila + (filas - 1) * REJILLA.separacion;
}

function conPosicion<T extends ConPosicion>(b: T, posicion: Posicion): T {
  return { ...b, posicion };
}

/**
 * Compacta hacia arriba sin solapes. El bloque movido entra en el orden por su
 * posición de destino y gana los empates: el vecino al que se le pasa por
 * encima cede su lugar.
 */
export function acomodar<T extends ConPosicion>(bloques: readonly T[], movidoId: string | null = null, cols: number = 12): T[] {
  const orden = bloques
    .map((b, i) => ({ b, i }))
    .sort(
      (x, y) =>
        x.b.posicion.fila - y.b.posicion.fila ||
        (x.b.id === movidoId ? -1 : y.b.id === movidoId ? 1 : 0) ||
        x.b.posicion.col - y.b.posicion.col ||
        x.i - y.i,
    );
  const puestos: Posicion[] = [];
  const porId = new Map<string, Posicion>();
  for (const { b } of orden) {
    const ancho = Math.max(1, Math.min(cols, Math.round(b.posicion.ancho)));
    const p: Posicion = {
      col: Math.max(0, Math.min(cols - ancho, Math.round(b.posicion.col))),
      fila: 0,
      ancho,
      alto: Math.max(1, Math.round(b.posicion.alto)),
    };
    while (puestos.some((q) => choca(p, q))) p.fila += 1;
    puestos.push(p);
    porId.set(b.id, p);
  }
  return bloques.map((b) => conPosicion(b, porId.get(b.id) ?? b.posicion));
}

/**
 * Reacomodo en tableta (6 columnas) y teléfono (1 columna), en orden de lectura
 * (fila y después columna). En 12 columnas devuelve las posiciones tal cual.
 *
 * - En 6 columnas, un bloque de 7 o más columnas ocupa las 6; los demás, 3.
 * - En 1 columna todos ocupan la columna entera, con el alto mínimo de su tipo
 *   si se pasa `altoMinimo`.
 */
export function reflujo<T extends ConPosicion>(
  bloques: readonly T[],
  cols: ColumnasDeRejilla,
  altoMinimo?: (b: T) => number,
): T[] {
  if (cols === 12) return bloques.map((b) => conPosicion(b, { ...b.posicion }));
  const orden = bloques
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.posicion.fila - y.b.posicion.fila || x.b.posicion.col - y.b.posicion.col || x.i - y.i);
  const puestos: Posicion[] = [];
  const porId = new Map<string, Posicion>();
  let piso = 0;
  for (const { b } of orden) {
    const ancho = cols === 1 ? 1 : b.posicion.ancho >= 7 ? 6 : 3;
    const alto = Math.max(1, Math.round(b.posicion.alto), cols === 1 && altoMinimo ? altoMinimo(b) : 1);
    let elegido: Posicion | null = null;
    for (let fila = piso; elegido === null; fila += 1) {
      for (let col = 0; col + ancho <= cols; col += 1) {
        const p = { col, fila, ancho, alto };
        if (!puestos.some((q) => choca(p, q))) {
          elegido = p;
          break;
        }
      }
    }
    puestos.push(elegido);
    porId.set(b.id, elegido);
    piso = elegido.fila;
  }
  return bloques.map((b) => conPosicion(b, porId.get(b.id) ?? b.posicion));
}

/** Bloques en orden de lectura: fila y después columna. Es el orden del foco por teclado. */
export function ordenDeLectura<T extends ConPosicion>(bloques: readonly T[]): T[] {
  return bloques
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.posicion.fila - y.b.posicion.fila || x.b.posicion.col - y.b.posicion.col || x.i - y.i)
    .map(({ b }) => b);
}
