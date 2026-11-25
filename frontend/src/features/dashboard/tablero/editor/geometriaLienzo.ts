/**
 * Geometría del lienzo de Diseño en píxeles: de celdas a rectángulos y de un
 * desplazamiento del puntero a celdas. La página se arma al ancho del lector y se
 * muestra a escala (`zoom/escala.ts`): los gestos trabajan con pasos de pantalla
 * (`escalarPasos`), y lo que se dibuja dentro de la página, con los de la página.
 *
 * Las filas del lienzo miden siempre `REJILLA.fila` (E3: no crecen con el contenido).
 * Las funciones aceptan aún una lista de altos de fila para el caso general; sin
 * ella, cada fila mide lo que dicen los pasos.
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

/** Los mismos pasos vistos a escala `s` (pantalla = página × s). */
export function escalarPasos(p: Pasos, s: number): Pasos {
  return { col: p.col * s, fila: p.fila * s, separacion: p.separacion * s };
}

/** Rectángulo a escala `s`. */
export function escalarRect(r: Rect, s: number): Rect {
  return { left: r.left * s, top: r.top * s, width: r.width * s, height: r.height * s };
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

/** Borde superior de la fila `n` (desde 0). Más allá de la lista, cada fila mide lo que dicen los pasos. */
export function topDeFila(n: number, filas: readonly number[], pasos: Pasos): number {
  const alto = pasos.fila - pasos.separacion;
  let y = 0;
  for (let i = 0; i < n; i += 1) y += (filas[i] ?? alto) + pasos.separacion;
  return y;
}

/** Fila (desde 0) que contiene el punto a `y` píxeles del borde superior de la rejilla. Encima de la rejilla, la 0. */
export function filaBajoElPunto(y: number, filas: readonly number[], pasos: Pasos): number {
  if (y <= 0) return 0;
  let n = 0;
  // Más allá de la lista, las filas miden lo que dicen los pasos.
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

/** Una separación medida durante un gesto: la línea entre dos bordes y cuánto mide en la página. */
export type Separacion = { eje: "x" | "y"; x: number; y: number; largo: number; medida: number };

type Bordes = { l: number; t: number; r: number; b: number };
const bordesDe = (r: Rect): Bordes => ({ l: r.left, t: r.top, r: r.left + r.width, b: r.top + r.height });

/**
 * Separación pareja (prototipo, `guias`): si el bloque queda a la misma distancia de su vecino de la izquierda y del
 * de la derecha (o del de arriba y del de abajo), las dos separaciones se marcan con su medida. Con un solo vecino o
 * con distancias distintas no se marca nada.
 */
export function separacionesDe(rect: Rect, otros: readonly Rect[]): Separacion[] {
  const R = bordesDe(rect);
  const os = otros.map(bordesDe);
  const enFila = os.filter((o) => o.t < R.b && o.b > R.t);
  const enCol = os.filter((o) => o.l < R.r && o.r > R.l);
  const izq = enFila.filter((o) => o.r <= R.l + 1).sort((a, z) => z.r - a.r)[0];
  const der = enFila.filter((o) => o.l >= R.r - 1).sort((a, z) => a.l - z.l)[0];
  const arr = enCol.filter((o) => o.b <= R.t + 1).sort((a, z) => z.b - a.b)[0];
  const aba = enCol.filter((o) => o.t >= R.b - 1).sort((a, z) => a.t - z.t)[0];
  const salida: Separacion[] = [];
  if (izq && der && R.l - izq.r > 0 && Math.abs(R.l - izq.r - (der.l - R.r)) <= 1) {
    const y = R.t + rect.height / 2;
    salida.push({ eje: "x", x: izq.r, y, largo: R.l - izq.r, medida: Math.round(R.l - izq.r) });
    salida.push({ eje: "x", x: R.r, y, largo: der.l - R.r, medida: Math.round(der.l - R.r) });
  }
  if (arr && aba && R.t - arr.b > 0 && Math.abs(R.t - arr.b - (aba.t - R.b)) <= 1) {
    const x = R.l + rect.width / 2;
    salida.push({ eje: "y", x, y: arr.b, largo: R.t - arr.b, medida: Math.round(R.t - arr.b) });
    salida.push({ eje: "y", x, y: R.b, largo: aba.t - R.b, medida: Math.round(aba.t - R.b) });
  }
  return salida;
}

/** Rectángulo entre dos puntos, en cualquier dirección. */
export function rectEntre(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function seTocan(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
}
