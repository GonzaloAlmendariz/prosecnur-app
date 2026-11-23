/**
 * Geometría del lienzo de Diseño en píxeles: de celdas a rectángulos y de un
 * desplazamiento del puntero a celdas. Las columnas tienen ancho fijo; las filas
 * miden al menos `REJILLA.fila` y crecen con el contenido, como en la vista del
 * lector, así que su alto se lee de la rejilla al empezar un gesto
 * (`filasMedidas`, de `grid-template-rows` resuelto) y no durante él.
 *
 * Puro: lo prueba `geometriaLienzo.test.ts`.
 */

import { REJILLA } from "../modelo/rejilla";
import { TABLERO_COLUMNAS, type Posicion } from "../modelo/tipos";

export type Pasos = {
  /** Ancho de una columna más su separación, en píxeles. */
  col: number;
  /** Alto de una fila más su separación. */
  fila: number;
  separacion: number;
};

export type Rect = { left: number; top: number; width: number; height: number };

/** Pasos de una rejilla de `anchoPx` de ancho interior. */
export function pasosDeRejilla(anchoPx: number, columnas: number = TABLERO_COLUMNAS): Pasos {
  const separacion = REJILLA.separacion;
  const anchoCol = Math.max(1, (anchoPx - separacion * (columnas - 1)) / columnas);
  return { col: anchoCol + separacion, fila: REJILLA.fila + separacion, separacion };
}

/** Rectángulo de una posición, relativo a la esquina de la rejilla. */
export function rectDe(p: Posicion, pasos: Pasos): Rect {
  return {
    left: p.col * pasos.col,
    top: p.fila * pasos.fila,
    width: p.ancho * pasos.col - pasos.separacion,
    height: p.alto * pasos.fila - pasos.separacion,
  };
}

/** Altos de las filas, leídos de `grid-template-rows` ya resuelto ("36px 52.5px 36px"). */
export function filasMedidas(plantilla: string): number[] {
  return plantilla
    .split(/\s+/)
    .map((v) => Number.parseFloat(v))
    .filter((v) => Number.isFinite(v) && v >= 0);
}

/** Borde superior de la fila `n` (desde 0). Más allá de las medidas, filas del alto de partida. */
export function topDeFila(n: number, filas: readonly number[], pasos: Pasos): number {
  let y = 0;
  for (let i = 0; i < n; i += 1) y += (filas[i] ?? REJILLA.fila) + pasos.separacion;
  return y;
}

/** Fila (desde 0) que contiene el punto a `y` píxeles del borde superior de la rejilla. Encima de la rejilla, la 0. */
export function filaBajoElPunto(y: number, filas: readonly number[], pasos: Pasos): number {
  if (y <= 0) return 0;
  let n = 0;
  // Más allá de las filas medidas, las filas miden el alto de partida.
  const tope = filas.length + Math.ceil(y / pasos.fila) + 1;
  while (n < tope && topDeFila(n + 1, filas, pasos) <= y) n += 1;
  return n;
}

/**
 * Cuántas filas recorre un borde que empieza en el límite de fila `desde` y se
 * desplaza `dy` píxeles: el límite de fila más cercano a donde queda. Con filas de
 * alto distinto, una fila alta pide más recorrido que una baja.
 */
export function filasRecorridas(dy: number, desde: number, filas: readonly number[], pasos: Pasos): number {
  const destino = topDeFila(desde, filas, pasos) + dy;
  if (destino <= 0) return -desde;
  let mejor = 0;
  let distancia = Number.POSITIVE_INFINITY;
  const tope = Math.max(filas.length, desde) + Math.ceil(Math.abs(dy) / pasos.fila) + 2;
  for (let n = 0; n <= tope; n += 1) {
    const d = Math.abs(topDeFila(n, filas, pasos) - destino);
    if (d < distancia) {
      distancia = d;
      mejor = n;
    }
  }
  return mejor - desde;
}

/** Alto de la rejilla en píxeles para `filas` filas ocupadas. */
export function altoDeRejilla(filas: number, pasos: Pasos): number {
  return Math.max(0, filas * pasos.fila - pasos.separacion);
}

/**
 * Guías de alineación: bordes del rectángulo que coinciden (a 1 px) con el borde
 * de otro bloque. Devuelve las coordenadas de las líneas verticales (`x`) y
 * horizontales (`y`), sin repetir.
 */
export function guiasDe(rect: Rect, otros: readonly Rect[]): { x: number[]; y: number[] } {
  const bordesX = otros.flatMap((o) => [o.left, o.left + o.width]);
  const bordesY = otros.flatMap((o) => [o.top, o.top + o.height]);
  const cerca = (bordes: number[], v: number) => bordes.some((b) => Math.abs(b - v) <= 1);
  const x = [rect.left, rect.left + rect.width].filter((v) => cerca(bordesX, v));
  const y = [rect.top, rect.top + rect.height].filter((v) => cerca(bordesY, v));
  return { x: [...new Set(x)], y: [...new Set(y)] };
}

/** Rectángulo entre dos puntos, en cualquier dirección. */
export function rectEntre(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function seTocan(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
}
