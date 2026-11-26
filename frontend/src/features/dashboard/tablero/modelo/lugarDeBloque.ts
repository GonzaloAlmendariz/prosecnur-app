/**
 * Dónde cae un bloque nuevo en la página (ADR 0151; rejilla de 12 columnas, sin compactación: el bloque queda donde se pone).
 *
 * - `lugarLibre`: un bloque añadido con un clic va al primer hueco de la última fila de bloques, llenando el ancho
 *   de la página antes de abrir otra fila. Sin hueco, al final, en la columna 0.
 * - `lugarAlSoltar`: un bloque soltado con el puntero cae donde se suelta. La columna queda centrada bajo el puntero
 *   y la fila es la del puntero (sobre un bloque: antes de él en su mitad de arriba, después en la de abajo). No sube
 *   al hueco que tenga encima: la guía que se ve durante el arrastre es el lugar exacto donde queda, y los vecinos
 *   que comparten celdas con ella bajan (`rejilla.apartar`).
 *
 * Puro: sin React.
 */

import { choca, filasOcupadas, type ConPosicion } from "./rejilla";
import { TABLERO_COLUMNAS, type Posicion } from "./tipos";

export type Tamano = { ancho: number; alto: number };

/** Primer hueco donde cabe el bloque, desde la fila donde empieza el último bloque de la página. */
export function lugarLibre(bloques: readonly ConPosicion[], tamano: Tamano, cols: number = TABLERO_COLUMNAS): { col: number; fila: number } {
  if (!bloques.length) return { col: 0, fila: 0 };
  const ancho = Math.max(1, Math.min(cols, Math.round(tamano.ancho)));
  const alto = Math.max(1, Math.round(tamano.alto));
  const fin = filasOcupadas(bloques);
  const desde = Math.max(...bloques.map((b) => b.posicion.fila));
  for (let fila = desde; fila < fin; fila += 1) {
    for (let col = 0; col + ancho <= cols; col += 1) {
      const p: Posicion = { col, fila, ancho, alto };
      if (!bloques.some((b) => choca(p, b.posicion))) return { col, fila };
    }
  }
  return { col: 0, fila: fin };
}

/**
 * Lugar donde queda un bloque de `tamano` soltado con su centro en la columna `col` (puede ser fraccionaria) y en la
 * fila `fila`: la posición que tendrá al agregarlo ahí.
 */
export function lugarAlSoltar(bloques: readonly ConPosicion[], tamano: Tamano, punto: { col: number; fila: number }, cols: number = TABLERO_COLUMNAS): Posicion {
  const ancho = Math.max(1, Math.min(cols, Math.round(tamano.ancho)));
  const alto = Math.max(1, Math.round(tamano.alto));
  const col = Math.max(0, Math.min(cols - ancho, Math.round(punto.col - ancho / 2)));
  // Sobre un bloque: en su mitad de arriba el nuevo entra en su lugar y el bloque cede; en la de abajo, va después.
  const celda = { col: Math.floor(punto.col), fila: Math.floor(punto.fila) };
  const debajo = bloques.find((x) => celda.col >= x.posicion.col && celda.col < x.posicion.col + x.posicion.ancho && celda.fila >= x.posicion.fila && celda.fila < x.posicion.fila + x.posicion.alto);
  const pedida = debajo ? (punto.fila < debajo.posicion.fila + debajo.posicion.alto / 2 ? debajo.posicion.fila : debajo.posicion.fila + debajo.posicion.alto) : Math.floor(punto.fila);
  const fila = Math.max(0, Math.min(filasOcupadas(bloques), pedida));
  return { col, fila, ancho, alto };
}
