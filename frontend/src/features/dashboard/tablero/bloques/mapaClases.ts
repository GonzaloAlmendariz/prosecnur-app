/**
 * Clases de color y orden de la lista del mapa (2026-11-24, tras la prueba con un estudio real).
 *
 * - El color va por clases que separan, no por un degradado continuo: con un área muy alta (una capital con más de
 *   la mitad de la muestra) el degradado dejaba todas las demás del mismo tono. Las clases se cortan por cuantiles
 *   de las cifras publicadas, hasta cinco, y cada una se rotula con la menor y la mayor cifra que reúne: ningún
 *   corte inventado.
 * - Un área con base pequeña no entra en las clases (su cifra no se compara con las demás): se dibuja con trama y
 *   en la lista va después de las de base suficiente, aunque su cifra sea más alta.
 *
 * Puro: sin React. Lo prueba `mapaClases.test.ts`.
 */

import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { AreaDelResultado, TerritorioDelResultado } from "../modelo/tipos";
import { enCasos, valorDelArea, type MedidaDelMapa } from "./territorio";

/** Una clase de color: las cifras que reúne (de la menor a la mayor) y su tono de la secuencia de datos (1 a 5). */
export type ClaseDelMapa = { desde: number; hasta: number; tono: number };

/** Color de cada tono de clase, escrito entero para que el token se reconozca donde se usa. */
const TONOS_CSS: Readonly<Record<number, string>> = {
  1: "var(--pulso-data-seq-1)",
  2: "var(--pulso-data-seq-2)",
  3: "var(--pulso-data-seq-3)",
  4: "var(--pulso-data-seq-4)",
  5: "var(--pulso-data-seq-5)",
};
export const colorDeTono = (tono: number): string => TONOS_CSS[tono] ?? TONOS_CSS[4];

/** Áreas de la lista que se ven sin desplegar; las demás van en "Otras (N)". */
export const PRIMERAS_DEL_MAPA = 10;

/** Tonos de la secuencia de datos (`--pulso-data-seq-1` a `-5`) repartidos entre `k` clases, del más claro al más oscuro. */
export function tonosDeClases(k: number): number[] {
  if (k <= 1) return [4];
  return Array.from({ length: k }, (_, i) => Math.round(1 + (i * 4) / (k - 1)));
}

/**
 * Clases por cuantiles: hasta `maximo` grupos con cerca del mismo número de áreas cada uno. Con menos cifras
 * distintas que clases, una clase por cifra. Cada clase dice la menor y la mayor cifra que reúne.
 */
export function clasesDelMapa(valores: readonly number[], maximo = 5): ClaseDelMapa[] {
  const v = valores.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (!v.length) return [];
  const distintos = new Set(v).size;
  const k = Math.max(1, Math.min(maximo, distintos));
  const techos: number[] = [];
  for (let i = 1; i <= k; i += 1) {
    const techo = v[Math.min(v.length - 1, Math.ceil((i * v.length) / k) - 1)];
    if (!techos.length || techo > techos[techos.length - 1]) techos.push(techo);
  }
  const grupos = techos.map(() => [] as number[]);
  for (const x of v) grupos[techos.findIndex((t) => x <= t)].push(x);
  const llenos = grupos.filter((g) => g.length);
  const tonos = tonosDeClases(llenos.length);
  return llenos.map((g, i) => ({ desde: g[0], hasta: g[g.length - 1], tono: tonos[i] }));
}

/** Índice de la clase de una cifra, o `-1` si no cae en ninguna. */
export function claseDe(valor: number, clases: readonly ClaseDelMapa[]): number {
  return clases.findIndex((c) => valor <= c.hasta);
}

/** ¿El área tiene base pequeña para la cifra que se muestra? Con los casos de cada área no aplica. */
export function esBasePequena(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, insuficiente: number): boolean {
  if (enCasos(medida, t, a) || t.cifra?.tipo === "cobertura") return false;
  if (valorDelArea(a, medida, t) === null) return false;
  return a.base_pequena || (a.base !== null && a.base < insuficiente);
}

/**
 * Orden de la lista del mapa y de las áreas ordenadas: primero las áreas con cifra y base suficiente, de mayor a
 * menor; después las de base pequeña, también de mayor a menor; al final las que no tienen cifra, en su orden.
 */
export function ordenDeLaLista(areas: readonly AreaDelResultado[], medida: MedidaDelMapa, t: TerritorioDelResultado, insuficiente: number): AreaDelResultado[] {
  const grupo = (a: AreaDelResultado) => (valorDelArea(a, medida, t) === null ? 2 : esBasePequena(a, medida, t, insuficiente) ? 1 : 0);
  return areas
    .map((a, i) => ({ a, i, g: grupo(a), v: valorDelArea(a, medida, t) ?? 0 }))
    .sort((x, y) => x.g - y.g || (x.g === 2 ? x.i - y.i : y.v - x.v || x.i - y.i))
    .map((x) => x.a);
}

/** Rango de una clase en palabras: "0.3 % a 0.8 %", "12 a 40 casos", "2.10 a 2.85"; una sola cifra si coinciden. */
export function textoDeClase(c: ClaseDelMapa, casos: boolean, promedio: boolean): string {
  const f = (x: number) => (casos ? formatoEntero(x) : promedio ? formatoDecimal(x, 2) : formatoPorcentaje(x));
  if (casos) return c.desde === c.hasta ? formatoCasos(c.hasta) : `${f(c.desde)} a ${formatoCasos(c.hasta)}`;
  return c.desde === c.hasta ? f(c.hasta) : `${f(c.desde)} a ${f(c.hasta)}`;
}
