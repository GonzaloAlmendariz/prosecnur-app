/**
 * Cuánto espera una miniatura de escena antes de dejar de esperar (QA del 2026-12-08: en el guion de Recorridos y en la
 * rejilla de Presentar alguna miniatura se quedaba con el esqueleto para siempre o no llegaba a dibujarse).
 *
 * Una miniatura dibuja su escena o, si sus cifras no llegan, un vacío propio dentro de su caja (C3); nunca un esqueleto
 * sin fin:
 * - La rejilla de Presentar monta las miniaturas una tras otra, cada una cuando la anterior tiene sus cifras. Si una no
 *   las tiene en `ESPERA_POR_MINIATURA_MS`, entra la siguiente igual: una escena atascada no deja a las demás sin dibujar.
 * - En el guion, una miniatura espera a que el escenario tenga las cifras de la escena elegida (así su primer pedido ya
 *   encuentra en caché lo que comparte). Si esa espera pasa de `ESPERA_POR_MINIATURA_MS`, se monta igual.
 * - Montada, el esqueleto la cubre hasta que su escena tiene cifras o hasta `TOPE_DEL_ESQUELETO_MS`. Pasado el tope sin
 *   cifras, la cubre el vacío; cuando llegan, se ve la escena.
 *
 * Archivo puro: sin React. Lo prueba `esperaDeMiniaturas.test.ts`.
 */

/** Lo que una miniatura espera a la anterior (rejilla) o al escenario (guion) antes de montarse igual. */
export const ESPERA_POR_MINIATURA_MS = 4000;
/** Lo más que el esqueleto cubre una miniatura montada que no tiene cifras. */
export const TOPE_DEL_ESQUELETO_MS = 8000;

/** El texto del vacío de una miniatura cuyas cifras no llegaron. */
export const MINIATURA_SIN_CIFRAS = "Vista previa no disponible";

export type EstadoDeMiniatura = {
  /** Ya entró en la vista de su contenedor. */
  vista: boolean;
  /** El escenario ya tiene las cifras de la escena elegida. */
  pedir: boolean;
  /** Pasó `ESPERA_POR_MINIATURA_MS` desde que entró en la vista. */
  esperaVencida: boolean;
  /** Su escena tiene cifras. */
  conCifras: boolean;
  /** Pasó `TOPE_DEL_ESQUELETO_MS` desde que se montó. */
  topeVencido: boolean;
};

/** Qué cubre la miniatura: el esqueleto mientras espera, el vacío si dejó de esperar sin cifras, nada con su escena. */
export type Cubierta = "esqueleto" | "vacio" | null;

/** ¿La miniatura monta su escenario? */
export function montaLaMiniatura(e: Pick<EstadoDeMiniatura, "vista" | "pedir" | "esperaVencida">): boolean {
  return e.vista && (e.pedir || e.esperaVencida);
}

/** Lo que cubre la miniatura en este momento. */
export function cubiertaDeMiniatura(e: EstadoDeMiniatura, montada: boolean): Cubierta {
  if (e.conCifras && montada) return null;
  return e.topeVencido ? "vacio" : "esqueleto";
}

/**
 * Cuántas miniaturas de la rejilla están montadas tras un paso: la siguiente entra cuando la última tiene cifras (`lista`)
 * o cuando su espera venció; nunca más que el total.
 */
export function miniaturasMontadas(montadas: number, total: number, paso: { lista: number } | { vencida: true }): number {
  const siguiente = "vencida" in paso ? montadas + 1 : Math.max(montadas, paso.lista + 2);
  return Math.min(total, Math.max(montadas, siguiente));
}
