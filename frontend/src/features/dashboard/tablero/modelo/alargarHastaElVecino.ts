/**
 * El hueco bajo un bloque más bajo que sus vecinos (Gonzalo, 2026-12-18: "el gráfico de la derecha no tiene la misma
 * altura que los dos de la izquierda, se ve un espacio feo en medio"). La franja de un bloque son los bloques de otras
 * columnas que comparten alguna de sus filas; si el más largo de ellos baja más que él y nadie ocupa las filas de en
 * medio en sus columnas, queda un espacio en blanco que el lector ve.
 *
 * Decidido por Gonzalo ("Arreglarlo en Diseño"): el lector respeta el alto guardado (enmienda 2026-11-26 del ADR 0151)
 * y el arreglo lo hace el analista. La sugerencia "hueco" (`buenasPracticasTablero.ts`) señala el bloque y "Posición y
 * tamaño" del inspector ofrece alargarlo hasta el alto que da `altoHastaElVecino`: solo crece, nunca se solapa y nunca
 * pasa del último bloque de la página.
 *
 * Puro y sin la app.
 */

import { choca, type ConPosicion } from "./rejilla";

const pie = (p: { fila: number; alto: number }) => p.fila + p.alto;

/** Crece `puestos[i]` en su lugar hasta el pie de su franja, sin pisar a nadie. */
function crecer(puestos: { col: number; fila: number; ancho: number; alto: number }[], i: number) {
  const p = puestos[i];
  // El pie al que llegan los vecinos de su franja.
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

/**
 * El alto con que el bloque `id` cerraría el hueco bajo él, con los demás donde están; `null` si no deja hueco (o no
 * está en la página).
 */
export function altoHastaElVecino(bloques: readonly ConPosicion[], id: string): number | null {
  const i = bloques.findIndex((b) => b.id === id);
  if (i < 0) return null;
  const puestos = bloques.map((b) => ({ ...b.posicion }));
  crecer(puestos, i);
  return puestos[i].alto > bloques[i].posicion.alto ? puestos[i].alto : null;
}

