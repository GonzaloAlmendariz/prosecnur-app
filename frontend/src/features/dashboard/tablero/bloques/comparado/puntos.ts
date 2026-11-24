/**
 * Geometría de los puntos y de la lista de un gráfico comparado (diseño de comparar gráficos, sección 2.1), portada de
 * `tmp/revamp-comparar/js/dibujo-barras.js` (`D.puntos`, `D.lista`) y `dibujo-comun.js` (`R.techo`, `R.formaDeGrupo`):
 *
 * - el eje de los puntos va de 0 al múltiplo de 10 que deja aire sobre la mayor cifra, con tres marcas (0, la mitad y
 *   el techo); el de una lista de promedios es la escala entera (de 1 a 5), con cinco marcas; el de una lista de
 *   porcentajes va de 0 a 100 %, sin marcas;
 * - cada grupo lleva su forma (círculo, cuadrado, triángulo, rombo, anillo), porque con 4 o 5 grupos el color ya no
 *   los separa;
 * - los puntos que se pisan se apartan en alto, alternados y en la medida en que se pisan; su posición en el eje no
 *   cambia.
 *
 * Todo es geometría del dibujo: largo, posición y orden de cifras que publicó el motor. Archivo puro.
 */

import type { EscalaDelIndicador } from "../indicador";

export type FormaDeGrupo = "circulo" | "cuadrado" | "triangulo" | "rombo" | "anillo";

const FORMAS: readonly FormaDeGrupo[] = ["circulo", "cuadrado", "triangulo", "rombo", "anillo"];

/** La forma del grupo `j` (en el orden del cuestionario). */
export const formaDeGrupo = (j: number): FormaDeGrupo => FORMAS[((j % FORMAS.length) + FORMAS.length) % FORMAS.length];

/** Rango del eje: [desde, hasta] en la unidad de la cifra (proporción de 0 a 1, o la escala del promedio). */
export type Rango = readonly [number, number];

/** El techo del eje de los puntos: el múltiplo de 10 puntos que deja aire sobre la mayor cifra, sin pasar de 100 %. */
export function techoDelEje(valores: readonly number[]): Rango {
  const mx = valores.length ? Math.max(...valores) * 100 : 0;
  return [0, Math.min(100, Math.ceil((mx + 1) / 10) * 10) / 100];
}

/** Las marcas del eje: tres en los puntos (cero, la mitad y el techo) y cinco en una lista de promedios. */
export function marcasDelRango(r: Rango, cuantas: 3 | 5): number[] {
  const pasos = cuantas - 1;
  return Array.from({ length: cuantas }, (_x, i) => r[0] + ((r[1] - r[0]) * i) / pasos);
}

/** Posición de 0 a 1 de una cifra en el eje. */
export function posicionEnRango(v: number, r: Rango): number {
  const ancho = r[1] - r[0];
  return ancho <= 0 ? 0 : Math.max(0, Math.min(1, (v - r[0]) / ancho));
}

/** Rango de una lista: la escala entera en un promedio; de 0 a 100 % en un porcentaje. */
export function rangoDeLista(escala: EscalaDelIndicador): Rango {
  return escala.tipo === "promedio" ? [escala.min, escala.max] : [0, 1];
}

/**
 * Cuánto se aparta cada punto de su fila, de -1 (arriba) a 1 (abajo), en la medida en que se pisa con sus vecinos
 * (`D.puntos` del prototipo). `posiciones`: de 0 a 1 en el eje, `null` sin cifra; `radio`: el del punto, en la misma
 * unidad. El primero, en orden de posición, sube; el siguiente baja, y así.
 */
export function desviosDePuntos(posiciones: readonly (number | null)[], radio: number): number[] {
  const fila = posiciones
    .map((px, j) => ({ j, px }))
    .filter((q): q is { j: number; px: number } => q.px !== null)
    .sort((p, q) => p.px - q.px || p.j - q.j);
  const desvio = posiciones.map(() => 0);
  if (radio <= 0) return desvio;
  fila.forEach((q, z) => {
    const antes = z ? Math.max(0, 2 * radio - (q.px - fila[z - 1].px)) : 0;
    const despues = z < fila.length - 1 ? Math.max(0, 2 * radio - (fila[z + 1].px - q.px)) : 0;
    const cuanto = Math.min(1, Math.max(antes, despues) / radio);
    desvio[q.j] = cuanto === 0 ? 0 : (z % 2 ? 1 : -1) * cuanto;
  });
  return desvio;
}

/** El hilo de una fila: de la menor a la mayor posición de sus puntos. `null` con menos de dos. */
export function hiloDe(posiciones: readonly (number | null)[]): { desde: number; hasta: number } | null {
  const p = posiciones.filter((x): x is number => x !== null);
  return p.length >= 2 ? { desde: Math.min(...p), hasta: Math.max(...p) } : null;
}

/**
 * Radio del punto en proporción del ancho del eje, para decidir si dos se pisan: el prototipo dibuja puntos de 9 u en
 * un eje que en foco mide unas 420 u.
 */
export const RADIO_DEL_PUNTO = 9 / 420;
