/**
 * La rejilla de los paneles por grupo (diseño de comparar gráficos, 2.1, "Paneles"; prototipo `dibujo-plano.js`,
 * `radarPaneles` y `mapaPaneles`): el mismo gráfico repetido una vez por grupo, con el Total primero, en una rejilla
 * pareja. Con 2 o 3 paneles van lado a lado; con 4, en una fila si el lugar es ancho y en 2 x 2 si no; con 5 o 6, en
 * 3 x 2; con 7 u 8, en 4 x 2. Todos los paneles tienen la misma caja, pase lo que pase con sus datos (C2).
 *
 * La escala común de los paneles la pone cada forma (`escalaComun`): es geometría del dibujo, no una cifra. Archivo
 * puro: lo prueba `paneles.test.ts`.
 */

/** Ancho de lugar, en unidades de lámina, desde el que cuatro paneles caben en una fila. */
export const ANCHO_PARA_CUATRO = 1000;

export function rejillaDePaneles(n: number, ancho: number): { columnas: number; filas: number } {
  const columnas = n <= 3 ? Math.max(1, n) : n === 4 ? (ancho >= ANCHO_PARA_CUATRO ? 4 : 2) : n <= 6 ? 3 : 4;
  return { columnas, filas: Math.ceil(Math.max(1, n) / columnas) };
}

/**
 * El tramo común de un eje para todos los paneles: de `min` a `max` de la escala o, en una escala abierta (media
 * numérica, conteo), desde 0 hasta el mayor valor de todos los paneles. Nunca el de cada panel por su cuenta.
 */
export function tramoComun(valores: readonly number[], escala: { min: number; max: number } | null): { lo: number; hi: number } {
  if (escala) return { lo: escala.min, hi: escala.max };
  const max = valores.length ? Math.max(...valores) : 0;
  return { lo: 0, hi: max > 0 ? max : 1 };
}
