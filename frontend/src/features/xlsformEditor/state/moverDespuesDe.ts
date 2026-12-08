// Mover una pregunta (o su bloque, si es sección o repetición) para que quede justo después de otra fila (H28,
// 2026-12-08): el aviso de Cálculos ofrece llevar el cálculo debajo de la pregunta que lee.
import type { BuilderStructure } from "../types";

/** Filas del survey con el bloque de `fila` movido después del bloque de `despuesDeFila`; null si no aplica. */
export function moverDespuesDe<T>(rows: readonly T[], structure: BuilderStructure, fila: number, despuesDeFila: number): T[] | null {
  const origen = structure.spans.get(fila) ?? { start: fila, end: fila };
  const destino = structure.spans.get(despuesDeFila) ?? { start: despuesDeFila, end: despuesDeFila };
  if (fila < 0 || fila >= rows.length || despuesDeFila < 0 || despuesDeFila >= rows.length) return null;
  // El destino no puede quedar dentro del bloque que se mueve.
  if (destino.start >= origen.start && destino.start <= origen.end) return null;
  const bloque = rows.slice(origen.start, origen.end + 1);
  const resto = [...rows.slice(0, origen.start), ...rows.slice(origen.end + 1)];
  const finDestino = destino.end < origen.start ? destino.end : destino.end - bloque.length;
  resto.splice(finDestino + 1, 0, ...bloque);
  return resto;
}
