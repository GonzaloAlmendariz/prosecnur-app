/**
 * Rótulo corto de un paso de la cascada ("Qué queda después de cada criterio").
 *
 * La etiqueta la decide el dato (ADR 0057): un paso no dice que recorta si su
 * fila dice "quedan fuera: ninguno", ni que no quita nada si quitó.
 *
 * - Un criterio cuyo detalle no se pudo leer (sin filas en la radiografía) pero
 *   que sí dejó fuera cursos-horario se dice como tal: recorta, y su detalle no
 *   se pudo leer (criteriosSinFilasI18b.ts).
 * - Un paso operativo (sin gate: facultad del curso, exclusiones manuales)
 *   también puede recortar; antes decía siempre "no quita cursos-horario".
 */
import type { CalcMuestraCriteriosCascadeStep } from "../../../../api/calcMuestraCriteriosI18b";

export function etiquetaPasoCascada(
  step: Pick<CalcMuestraCriteriosCascadeStep, "criterion_id" | "gate" | "status" | "total">,
  sinDetalle: ReadonlySet<string> = new Set(),
): string {
  const quita = (step.total?.excluded_ch ?? 0) > 0;
  if (sinDetalle.has(step.criterion_id) && quita) return "recorta el marco; su detalle no se pudo leer";
  if (!step.gate) return quita ? "recorta el marco" : "no quita cursos-horario";
  if (step.status !== "aplicado") return "todavía no se aplicó";
  return quita ? "recorta el marco" : "se aplicó y no quitó ninguno";
}
