/**
 * Dona con más opciones que tonos distintos. La paleta categórica distingue `TONOS_DISTINTOS` colores; con más
 * arcos, un color nombraría varias porciones. Entonces el dibujo conserva las `TONOS_DISTINTOS - 1` opciones mayores,
 * cada una con su tono, y reúne las demás en un solo arco, "Otras opciones", con un tono neutro. La lista de cifras
 * sigue completa: las opciones reunidas van bajo "Otras opciones", sin color propio.
 *
 * Solo el dibujo y su leyenda cambian. El arco reunido ocupa el largo que ocupaban sus opciones (geometría); no se
 * escribe como porcentaje, porque sería una suma hecha en el navegador: su rótulo es "Otras opciones (N)" y cada
 * opción reunida conserva su propia cifra en la leyenda.
 *
 * Archivo puro: sin React.
 */

import type { Celda } from "../modelo/tipos";

/** Tonos que la paleta categórica distingue antes de repetirse (`tonoCategorico`, módulo 8). */
export const TONOS_DISTINTOS = 8;

export const ROTULO_OTRAS = "Otras opciones";

type ArcoBase = { celda: Celda; i: number; desde: number; largo: number };

/** Un arco del dibujo: una opción con su tono (`tono`, índice de la paleta) o el arco reunido (`tono: null`). */
export type ArcoDibujado = { clave: string; celda: Celda | null; i: number; tono: number | null; desde: number; largo: number; reunidas: readonly Celda[] };

export type DonaAgrupada = {
  arcos: ArcoDibujado[];
  /** Índice de paleta de cada opción que conserva su arco, por su posición en la lista. */
  tonoDe: Map<number, number>;
  /** Posiciones de las opciones reunidas en "Otras opciones" (vacío si no hizo falta). */
  reunidas: Set<number>;
  /** Suma de los arcos reunidos, en porcentaje del contorno (0 si no hizo falta). */
  largoReunido: number;
};

/**
 * Con `TONOS_DISTINTOS` arcos o menos, cada opción conserva su arco y su tono de siempre (el de su posición). Con
 * más, las mayores conservan su arco en su orden y toman los tonos en ese orden; las demás van a un arco al final.
 * `conColorPropio` dice si la pregunta trae el color de cada opción: entonces no se reúne nada (lo eligió el autor).
 */
export function agruparDona(arcos: readonly ArcoBase[], tonoDePosicion: (i: number) => number, conColorPropio: boolean): DonaAgrupada {
  if (conColorPropio || arcos.length <= TONOS_DISTINTOS) {
    const tonoDe = new Map(arcos.map((a) => [a.i, tonoDePosicion(a.i)]));
    return {
      arcos: arcos.map((a) => ({ clave: `${a.celda.codigo ?? "x"}-${a.i}`, celda: a.celda, i: a.i, tono: tonoDePosicion(a.i), desde: a.desde, largo: a.largo, reunidas: [] })),
      tonoDe,
      reunidas: new Set(),
      largoReunido: 0,
    };
  }
  const guardar = TONOS_DISTINTOS - 1;
  // Las mayores por largo; a igual largo, la primera de la lista.
  const mayores = new Set([...arcos].sort((a, b) => b.largo - a.largo || a.i - b.i).slice(0, guardar).map((a) => a.i));
  const tonoDe = new Map<number, number>();
  const dibujados: ArcoDibujado[] = [];
  let desde = 0;
  for (const a of arcos) {
    if (!mayores.has(a.i)) continue;
    const tono = tonoDe.size;
    tonoDe.set(a.i, tono);
    dibujados.push({ clave: `${a.celda.codigo ?? "x"}-${a.i}`, celda: a.celda, i: a.i, tono, desde, largo: a.largo, reunidas: [] });
    desde += a.largo;
  }
  const menores = arcos.filter((a) => !mayores.has(a.i));
  const largoReunido = menores.reduce((s, a) => s + a.largo, 0);
  dibujados.push({ clave: "otras", celda: null, i: -1, tono: null, desde, largo: Math.min(100 - desde, largoReunido), reunidas: menores.map((a) => a.celda) });
  return { arcos: dibujados, tonoDe, reunidas: new Set(menores.map((a) => a.i)), largoReunido };
}
