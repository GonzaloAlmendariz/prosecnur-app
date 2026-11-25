/**
 * Geometría de las donas por grupo (tanda 2 del diseño de comparar gráficos; prototipo `dibujo-partes.js`, `D.donas`):
 * el arco de cada respuesta en un anillo, con la misma convención que la dona sin comparar (`Dona.tsx`): inicio y largo
 * en porcentaje del contorno, desde arriba y en el sentido del reloj, solo para las respuestas con cifra mayor que cero.
 *
 * Disposición: con dos grupos en un lugar ancho (900 u o más), las dos donas a los lados y la leyenda al centro con las
 * cifras de cada una junto a ella; si no, las donas en fila (tres, o dos en un lugar angosto) y debajo una tabla con la
 * respuesta, el Total y la cifra de cada grupo. En el lugar ancho, una columna a la izquierda lleva el anillo del Total.
 *
 * Todo es geometría: el largo de cada arco es el porcentaje que publicó el motor. Archivo puro.
 */

import type { Celda } from "../../modelo/tipos";

export type ArcoDeDona = { codigo: string | null; i: number; desde: number; largo: number };

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** Los arcos de un anillo, en el orden de las respuestas (las celdas, una por fila). */
export function arcosDelAnillo(celdas: readonly (Celda | null | undefined)[], codigos: readonly (string | null)[]): ArcoDeDona[] {
  let acumulado = 0;
  return celdas.flatMap((c, i) => {
    if (!publicable(c) || c.valor <= 0) return [];
    const largo = Math.min(100 - acumulado, c.valor * 100);
    const arco = { codigo: codigos[i] ?? null, i, desde: acumulado, largo };
    acumulado += largo;
    return [arco];
  });
}

/** Ancho desde el que las dos donas van a los lados, con la leyenda al centro (u de lámina, `D.donas`). */
export const ANCHO_CON_CENTRO = 900;

export type DisposicionDeDonas = "centro" | "fila" | "angosta";

/** Cómo se disponen las donas: al centro con dos grupos y ancho; en fila con el anillo del Total; o angostas, sin él. */
export function disposicionDeDonas(g: number, ancho: number): DisposicionDeDonas {
  if (ancho < ANCHO_CON_CENTRO) return "angosta";
  return g === 2 ? "centro" : "fila";
}

/** Atributos del arco en un círculo de radio `r` con `pathLength=100`: empieza arriba y gira en el sentido del reloj. */
export function trazoDelArco(a: Pick<ArcoDeDona, "desde" | "largo">): { strokeDasharray: string; strokeDashoffset: string } {
  return { strokeDasharray: `${a.largo.toFixed(3)} ${(100 - a.largo).toFixed(3)}`, strokeDashoffset: (25 - a.desde).toFixed(3) };
}

/** Ángulos de corte entre arcos (en porcentaje del contorno), para el filete del color del fondo que los separa. */
export function cortesDelAnillo(arcos: readonly Pick<ArcoDeDona, "desde" | "largo">[]): number[] {
  if (arcos.length < 2) return [];
  return arcos.map((a) => a.desde);
}
