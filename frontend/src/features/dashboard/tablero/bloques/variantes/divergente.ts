/**
 * Geometría de las barras divergentes (variante `divergente` de la escala, `modelo/varianteDeBloque.ts`): la escala
 * centrada en el punto neutro, las respuestas de un lado hacia la izquierda y las del otro hacia la derecha. El punto
 * neutro, si la escala tiene un número impar de respuestas, queda partido por el centro. Las residuales ("No sabe",
 * "No responde") no entran en la barra: van aparte, en gris, con su cifra.
 *
 * Los tonos son los de la escala del estándar de informes (`--pulso-std-escala-*`, el mismo del motor de Gráficos):
 * naranja y amarillo hacia un extremo, verdes hacia el otro y el gris neutro al centro.
 *
 * Archivo puro: no calcula cifras; reparte las que publicó R.
 */

import type { Celda } from "../../modelo/tipos";

export type TramoDivergente = { celda: Celda; desde: number; ancho: number; tono: string };

export type FilaDivergente = { tramos: TramoDivergente[]; residuales: Celda[]; izquierda: number; derecha: number };

const publicada = (c: Celda): number => (c.estado === "publicable" && c.valor !== null && c.valor > 0 ? c.valor : 0);

const NEGATIVOS = ["var(--pulso-std-escala-1)", "var(--pulso-std-escala-2)"];
const POSITIVOS = ["var(--pulso-std-escala-3)", "var(--pulso-std-escala-4)"];
const NEUTRO = "var(--pulso-std-neutro)";

/** Tono de la respuesta `j` de un lado de `m` respuestas, contado desde el centro (0 es la más cercana). */
function tonoDelLado(lado: readonly string[], j: number, m: number, haciaAfuera: boolean): string {
  const lejos = m <= 1 ? false : j >= Math.ceil(m / 2);
  return haciaAfuera ? lado[lejos ? 1 : 0] : lado[lejos ? 0 : 1];
}

/**
 * Lado de cada respuesta y su extensión (proporción) a la izquierda y a la derecha del centro. `desde` y `ancho` van en
 * proporción del total, contados desde el centro: negativo a la izquierda.
 */
export function filaDivergente(celdas: readonly Celda[], esResidual: (c: Celda) => boolean): FilaDivergente {
  const residuales = celdas.filter(esResidual);
  const escala = celdas.filter((c) => !esResidual(c));
  const k = escala.length;
  const neutro = k % 2 === 1 ? (k - 1) / 2 : null;
  const mitad = Math.floor(k / 2);
  const tramos: TramoDivergente[] = [];
  const mitadNeutro = neutro === null ? 0 : publicada(escala[neutro]) / 2;
  if (neutro !== null) tramos.push({ celda: escala[neutro], desde: -mitadNeutro, ancho: mitadNeutro * 2, tono: NEUTRO });
  // Izquierda: de la más cercana al centro hacia afuera.
  let izq = mitadNeutro;
  for (let j = 0; j < mitad; j += 1) {
    const c = escala[mitad - 1 - j];
    const v = publicada(c);
    tramos.push({ celda: c, desde: -(izq + v), ancho: v, tono: tonoDelLado(NEGATIVOS, j, mitad, false) });
    izq += v;
  }
  let der = mitadNeutro;
  const inicio = neutro === null ? mitad : neutro + 1;
  for (let j = 0; j < k - inicio; j += 1) {
    const c = escala[inicio + j];
    const v = publicada(c);
    tramos.push({ celda: c, desde: der, ancho: v, tono: tonoDelLado(POSITIVOS, j, k - inicio, true) });
    der += v;
  }
  return { tramos, residuales, izquierda: izq, derecha: der };
}

/** Media pista: lo más largo que llega un lado en cualquiera de las filas, para que todas compartan la escala. */
export function mediaPista(filas: readonly FilaDivergente[]): number {
  return Math.max(0.0001, ...filas.flatMap((f) => [f.izquierda, f.derecha]));
}

/**
 * Lo más lejos que llega cada lado en cualquiera de las filas (ítem 16 del checklist del 2026-11-26). La pista se reparte
 * en esa proporción: el centro queda donde lo pide la escala y no a la mitad, y las barras usan todo el ancho en lugar de
 * dejar vacío el lado que llega menos. Todas las filas comparten el centro y la escala.
 */
export function extremos(filas: readonly FilaDivergente[]): { izquierda: number; derecha: number; total: number } {
  const izquierda = Math.max(0, ...filas.map((f) => f.izquierda));
  const derecha = Math.max(0, ...filas.map((f) => f.derecha));
  return { izquierda, derecha, total: Math.max(0.0001, izquierda + derecha) };
}

/** Posición de un tramo en la pista, en porcentaje de su ancho: dónde empieza y cuánto mide. */
export function enLaPista(t: Pick<TramoDivergente, "desde" | "ancho">, e: { izquierda: number; total: number }): { left: number; width: number } {
  return { left: ((e.izquierda + t.desde) / e.total) * 100, width: (t.ancho / e.total) * 100 };
}
