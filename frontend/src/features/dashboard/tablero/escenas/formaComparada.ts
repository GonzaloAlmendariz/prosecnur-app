/**
 * Forma de un gráfico comparado en una escena ("comparar por", contrato de escenas, 1.10; requisito del dueño del
 * 2026-11-23): un gráfico comparado muestra todas sus opciones con todos sus grupos, legibles, y la forma se elige para
 * que quepa en su lugar, nunca para dejar filas fuera.
 *
 * - Barras agrupadas (una barra por grupo bajo cada opción, como el prototipo) mientras quepan con la letra menor
 *   legible en sala: hasta tres grupos y pocas opciones.
 * - Mapa de calor de opción por grupo (las opciones en filas, los grupos en columnas, la cifra escrita en cada celda)
 *   con cuatro grupos o más, o cuando las barras no caben: cada opción ocupa una fila, tenga los grupos que tenga.
 *
 * Solo como último recurso, si ni el mapa de calor cabe, el ajuste deja filas fuera (`ajuste.ts`) en el orden de
 * `ordenDeSalida`: nunca la opción resaltada ni las de mayor valor.
 *
 * En una escena con varios gráficos comparados todos toman la misma forma (`formaDeLaEscena`): si uno necesita el mapa
 * de calor, los demás también, para que la escena quede pareja (dos gráficos lado a lado nunca mezclan barras y mapa).
 *
 * La forma sale del número de grupos y de opciones que publica el motor y del alto del lugar: no se calcula ninguna
 * cifra. Archivo puro: lo prueba `formaComparada.test.ts`.
 */

export type FormaComparada = "agrupadas" | "calor";

/** Desde cuántos grupos las barras agrupadas dejan de leerse en sala: cada opción pasa a una fila del mapa de calor. */
export const GRUPOS_PARA_CALOR = 4;

/**
 * Alto de una barra agrupada con la letra menor legible, en píxeles de escena (medido en la app: 20 px por barra con la
 * escena apretada), y el aire entre una opción y la siguiente.
 */
export const ALTO_DE_BARRA_AGRUPADA = 20;
export const AIRE_ENTRE_OPCIONES = 8;

/** Lo que el bloque gasta fuera de sus filas: la leyenda de los grupos, el rótulo, el pie y el relleno. */
export const ALTO_FUERA_DE_LAS_FILAS = 72;

/** ¿Las barras agrupadas de `opciones` por `grupos` caben en un lugar de `alto` px de escena? */
export function cabenLasAgrupadas(grupos: number, opciones: number, alto: number): boolean {
  const filas = opciones * (Math.max(1, grupos) * ALTO_DE_BARRA_AGRUPADA + AIRE_ENTRE_OPCIONES);
  return filas + ALTO_FUERA_DE_LAS_FILAS <= alto;
}

/** La forma del gráfico comparado: barras agrupadas si caben y son pocos grupos; si no, el mapa de calor. */
export function formaComparada(grupos: number, opciones: number, alto: number): FormaComparada {
  if (grupos >= GRUPOS_PARA_CALOR) return "calor";
  return cabenLasAgrupadas(grupos, opciones, alto) ? "agrupadas" : "calor";
}

/** La forma común de los gráficos comparados de una escena: el mapa de calor si alguno lo necesita. `null` sin ninguno. */
export function formaDeLaEscena(formas: readonly FormaComparada[]): FormaComparada | null {
  if (!formas.length) return null;
  return formas.includes("calor") ? "calor" : "agrupadas";
}
