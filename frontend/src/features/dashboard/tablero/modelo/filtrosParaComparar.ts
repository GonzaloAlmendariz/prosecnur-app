/**
 * Qué filtros declarados se ofrecen en "Comparar por" (ADR 0151, enmienda del 2026-11-27, cuarta). Archivo aparte para
 * que el visor publicado lo use sin arrastrar las operaciones del editor. Espejo de `.tablero_cortes_para_comparar` (R).
 */

import type { Cortes } from "./tipos";

/** Los filtros declarados que el lector puede elegir en "Comparar por", en su orden. Sin `comparar`, todos. */
export function filtrosParaComparar(cortes: Pick<Cortes, "variables" | "comparar">): string[] {
  const { comparar } = cortes;
  return comparar ? cortes.variables.filter((v) => comparar.includes(v)) : [...cortes.variables];
}
