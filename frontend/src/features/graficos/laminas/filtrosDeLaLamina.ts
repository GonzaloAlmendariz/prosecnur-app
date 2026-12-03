// ADR 0157, paso 4b: las cifras de las fichas de una lámina (Excluir respuestas, Corte) salen sobre la misma base que
// la lámina, así que sus categorías se piden con los filtros de la lámina.

/**
 * Los filtros de una lámina como texto para pedir sus categorías, o "" sin filtros. Una lámina de un grupo que se
 * repite está acotada a un servicio (`{ current_code: "acnur" }`); sin el filtro, las cifras de cada categoría
 * contarían todos los servicios mientras la base de la lámina cuenta uno.
 */
export function filtrosDeLaLamina(filtros: unknown): string {
  if (Array.isArray(filtros)) return filtros.length ? JSON.stringify(filtros) : "";
  if (filtros && typeof filtros === "object") return Object.keys(filtros).length ? JSON.stringify(filtros) : "";
  return "";
}
