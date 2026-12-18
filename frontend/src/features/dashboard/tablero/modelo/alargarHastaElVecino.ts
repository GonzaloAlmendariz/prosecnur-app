/**
 * Sin hueco debajo de un bloque más bajo que sus vecinos (Gonzalo, 2026-12-18: "el gráfico de la derecha no tiene la
 * misma altura que los dos de la izquierda, se ve un espacio feo en medio"). En la lectura, un bloque baja sobre las
 * filas que nadie ocupa en sus columnas hasta el pie del vecino más bajo de su franja: los bloques que comparten
 * alguna de sus filas, en otras columnas. Solo crece, nunca se solapa y nunca pasa del último bloque de la página.
 * Diseño guarda y muestra el alto que puso el analista; esto es solo cómo se reparte el aire al leer.
 *
 * Puro y sin la app.
 */

import { choca, type ConPosicion } from "./rejilla";

const pie = (p: { fila: number; alto: number }) => p.fila + p.alto;

export function alargarHastaElVecino<T extends ConPosicion>(bloques: readonly T[]): T[] {
  const puestos = bloques.map((b) => ({ ...b.posicion }));
  for (let i = 0; i < puestos.length; i += 1) {
    const p = puestos[i];
    // El pie al que llegan los vecinos de su franja (con lo que ya crecieron antes).
    let meta = pie(p);
    for (let j = 0; j < puestos.length; j += 1) {
      const q = puestos[j];
      if (j !== i && q.fila < pie(p) && pie(q) > p.fila) meta = Math.max(meta, pie(q));
    }
    while (pie(p) < meta) {
      const franja = { col: p.col, fila: pie(p), ancho: p.ancho, alto: 1 };
      if (puestos.some((q, j) => j !== i && choca(franja, q))) break;
      p.alto += 1;
    }
  }
  return bloques.map((b, i) => (puestos[i].alto === b.posicion.alto ? b : { ...b, posicion: puestos[i] }));
}
