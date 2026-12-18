/**
 * Cuántas opciones a la vez admite cada filtro del lector (hilo "Filtrar el Dashboard con varias opciones", 2026-12-18).
 *
 * El tablero publicado no tiene motor: cada combinación de filtros que el lector puede elegir viaja calculada en el
 * paquete (un "estado"). Elegir varias opciones de un filtro multiplica los estados: once regiones de a dos son 55
 * combinaciones más; de a tres, 165 más. Por eso cada filtro admite hasta un número de opciones a la vez, el mismo en
 * la Vista previa y en el publicado, que se reparte con esta regla:
 *
 * - Sin `cortes.varias_opciones` (lo enciende quien arma el tablero, en Datos, Filtros), una opción por filtro.
 * - Con protección estricta, una opción por filtro (la suma de dos dejaría despejar una cifra oculta por resta).
 * - Cada combinación de dos o más opciones de un filtro es un estado. Un filtro con varias opciones se usa solo: no se
 *   combina con otro filtro (con cada opción de otro filtro, once regiones de a dos ya serían 55 por cada una). Con
 *   otro filtro elegido, cada uno va de a una opción, como antes.
 * - Se sube el tope de todos los filtros a la par, de a uno, en el orden en que el tablero los declara, mientras los
 *   estados nuevos quepan en `PRESUPUESTO_DE_VARIAS` y el total en el tope del paquete. Un filtro que ya no cabe se
 *   queda donde llegó; los demás siguen subiendo.
 *
 * El motor arma el paquete con la misma regla (`.tablero_paquete_opciones_a_la_vez`, dashboard_tablero_paquete.R) y la
 * escribe en el índice; el visor la lee de ahí. Archivo puro.
 */

/** Estados nuevos que el armado admite por las varias opciones (aparte de los de siempre). */
export const PRESUPUESTO_DE_VARIAS = 300;
/** Tope de estados del paquete (`TABLERO_PAQUETE_MAX_ESTADOS`). */
export const TOPE_DE_ESTADOS = 1000;

export type FiltroConCategorias = { variable: string; categorias: number };

/** Combinaciones de `k` en `n`. */
function combinaciones(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i += 1) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Combinaciones de 2 a `m` opciones de `n`. */
export function combinacionesHasta(n: number, m: number): number {
  let s = 0;
  for (let j = 2; j <= Math.min(m, n); j += 1) s += combinaciones(n, j);
  return s;
}

/** Estados de siempre: sin filtro, cada opción y, si se combinan dos, cada par. */
export function estadosDeSiempre(filtros: readonly FiltroConCategorias[], cruzarDos: boolean): number {
  let total = 1 + filtros.reduce((s, f) => s + f.categorias, 0);
  if (cruzarDos) for (let i = 0; i < filtros.length; i += 1) for (let j = i + 1; j < filtros.length; j += 1) total += filtros[i].categorias * filtros[j].categorias;
  return total;
}

/** Estados nuevos de un filtro con tope `m`: sus combinaciones de 2 a `m` opciones, solas. */
export function estadosDeVarias(filtros: readonly FiltroConCategorias[], i: number, m: number): number {
  return combinacionesHasta(filtros[i].categorias, m);
}

/** Tope de opciones a la vez de cada filtro, por variable. */
export function opcionesALaVez(
  filtros: readonly FiltroConCategorias[],
  cruzarDos: boolean,
  proteccion: "aviso" | "estricta",
  varias = true,
): Record<string, number> {
  const topes = filtros.map(() => 1);
  const out = () => Object.fromEntries(filtros.map((f, i) => [f.variable, topes[i]]));
  if (proteccion === "estricta" || !varias) return out();
  const presupuesto = Math.max(0, Math.min(PRESUPUESTO_DE_VARIAS, TOPE_DE_ESTADOS - estadosDeSiempre(filtros, cruzarDos)));
  let usado = 0;
  let subio = true;
  while (subio) {
    subio = false;
    for (let i = 0; i < filtros.length; i += 1) {
      if (topes[i] >= filtros[i].categorias) continue;
      const extra = estadosDeVarias(filtros, i, topes[i] + 1) - estadosDeVarias(filtros, i, topes[i]);
      if (usado + extra > presupuesto) continue;
      usado += extra;
      topes[i] += 1;
      subio = true;
    }
  }
  return out();
}

/** Estados nuevos que suman los topes (para el resumen del paquete). */
export function estadosPorVarias(filtros: readonly FiltroConCategorias[], topes: Readonly<Record<string, number>>): number {
  return filtros.reduce((s, f, i) => s + estadosDeVarias(filtros, i, topes[f.variable] ?? 1), 0);
}

/** "Hasta 3 opciones a la vez por filtro" o, si los topes difieren, "De 3 a 6 opciones a la vez por filtro"; `null` con una. */
export function textoDeTopes(topes: readonly number[]): string | null {
  const max = Math.max(1, ...topes);
  if (max <= 1) return null;
  const min = Math.min(...topes);
  return min === max ? `Hasta ${max} opciones a la vez por filtro` : `De ${min} a ${max} opciones a la vez por filtro`;
}

/** Causa de una opción que no se puede sumar por el tope del filtro. */
export function causaDelTopeDeOpciones(tope: number): string {
  return tope === 2 ? "Hasta 2 opciones a la vez en este filtro" : `Hasta ${tope} opciones a la vez en este filtro`;
}

/** Causa de las opciones de los demás filtros mientras uno lleva varias opciones. */
export const CAUSA_SE_USA_SOLO = "Un filtro con varias opciones se usa solo";
