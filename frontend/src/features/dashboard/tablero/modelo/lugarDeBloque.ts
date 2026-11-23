/**
 * Dónde cae un bloque nuevo en la página (ADR 0151; rejilla de 12 columnas con compactación hacia arriba).
 *
 * - `lugarLibre`: un bloque añadido con un clic va al primer hueco de la última fila de bloques, llenando el ancho
 *   de la página antes de abrir otra fila. Sin hueco, al final, en la columna 0.
 * - `lugarAlSoltar`: un bloque soltado con el puntero cae donde se suelta. La columna queda centrada bajo el puntero
 *   y la fila es la del puntero (sobre un bloque: antes de él en su mitad de arriba, después en la de abajo);
 *   después sube lo que la compactación le deje, con la misma regla que usa el lienzo al mover
 *   (`rejilla.acomodar`), así la guía que se ve durante el arrastre es el lugar exacto donde queda.
 * - `compactarPaginas`: las posiciones de un documento con la regla del lienzo. Un tablero armado fuera del editor
 *   puede traer huecos; al abrirlo se compacta una vez, para que el primer cambio no mueva bloques que nadie tocó.
 *
 * Puro: sin React.
 */

import { acomodar, choca, filasOcupadas, type ConPosicion } from "./rejilla";
import { TABLERO_COLUMNAS, type Posicion, type Tablero } from "./tipos";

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

const ID_DE_LA_GUIA = "\u0000guia";

/**
 * Lugar donde queda un bloque de `tamano` soltado con su centro en la columna `col` (puede ser fraccionaria) y en la
 * fila `fila`: la posición ya compactada, que es la que tendrá al agregarlo ahí.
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
  const guia: ConPosicion = { id: ID_DE_LA_GUIA, posicion: { col, fila, ancho, alto } };
  const acomodados = acomodar([...bloques, guia], ID_DE_LA_GUIA, cols);
  return acomodados[acomodados.length - 1].posicion;
}

const iguales = (a: Posicion, b: Posicion) => a.col === b.col && a.fila === b.fila && a.ancho === b.ancho && a.alto === b.alto;

/** El documento con cada página compactada como lo hace el lienzo. Si ya lo estaba, devuelve el mismo objeto. */
export function compactarPaginas(t: Tablero): Tablero {
  let cambio = false;
  const paginas = t.paginas.map((p) => {
    const acomodados = acomodar(p.bloques, null, TABLERO_COLUMNAS);
    if (acomodados.every((b, i) => iguales(b.posicion, p.bloques[i].posicion))) return p;
    cambio = true;
    return { ...p, bloques: acomodados };
  });
  return cambio ? { ...t, paginas } : t;
}
