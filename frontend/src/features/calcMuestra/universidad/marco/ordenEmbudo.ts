import type { CriterioVariable } from "../../../../api/client";
import type { CalcMuestraCriteriosCascada } from "../../../../api/calcMuestraCriteriosI18b";

/**
 * El orden del embudo es uno, el del motor (`.cm_criterios_orden_motor` en
 * `api/R/calc_muestra_aulas_criterios_cascada.R`).
 *
 * Había tres: el del motor, el de la tarjeta de facultad (docente antes que
 * sesión) y el respaldo que vivía aquí (matriculados primero y el mínimo
 * penúltimo). La cifra de cada tarjeta, "quitarla deja fuera N", se calcula en
 * el orden del motor: dos criterios que se solapan quitan distinto según cuál
 * va antes, así que leer la lista en otro orden describe un embudo que no
 * corrió. `ordenEmbudoMotor.contract.test.ts` compara esta lista con el fuente
 * del motor.
 */
export const ORDEN_EMBUDO_MOTOR = [
  "formation", "condition", "age", "faculty", "level",
  "minEligible",
  "modality", "condicion_curso", "course_level", "session_type",
  "teacher_type", "campus", "enrolled_total",
  "c7", "c8_facultad", "c8",
] as const;

/** Cierre del embudo: el motor siempre termina con las exclusiones manuales. */
const CIERRE = "manual_excluded";

/** Pasos que forman la composición, en el orden del motor. */
const PASOS_COMPOSICION = ["c7", "c8_facultad", "c8"];

/**
 * El orden real lo publica la cascada; sin ella (un marco recién abierto) se
 * usa la lista del motor con los criterios que el catálogo trae.
 */
export function ordenEmbudoDelMotor(
  cascada: CalcMuestraCriteriosCascada | null | undefined,
  variables: readonly CriterioVariable[],
): string[] {
  const pasos = cascada?.steps ?? [];
  if (pasos.length) return pasos.map((p) => p.criterion_id);
  return ordenCriteriosEmbudo(variables);
}

/**
 * Respaldo sin cascada: la lista del motor, con los criterios de curso-horario
 * que el catálogo trae, el mínimo y la composición (que no son variables del
 * catálogo) y al final las exclusiones manuales. Lo que el motor no ordena va
 * detrás de lo ordenado, como hace `.cm_criterios_step_specs`.
 */
export function ordenCriteriosEmbudo(variables: readonly CriterioVariable[]): string[] {
  const presentes = new Set(variables.map((v) => v.id));
  const siempre = new Set<string>(["minEligible", ...PASOS_COMPOSICION]);
  const conocidos = ORDEN_EMBUDO_MOTOR.filter((id) => presentes.has(id) || siempre.has(id));
  const motor = new Set<string>(ORDEN_EMBUDO_MOTOR);
  const resto = variables.map((v) => v.id).filter((id) => !motor.has(id) && id !== CIERRE);
  return [...conocidos, ...resto, CIERRE];
}

/**
 * Ordena ids de criterio según el embudo: el de la cascada si está publicada,
 * si no el del motor. Lo que ninguno ordena queda al final en su orden de
 * llegada. Es lo que usa la tarjeta de facultad para montar sus criterios.
 */
export function ordenarPorEmbudo(
  ids: readonly string[],
  cascada: CalcMuestraCriteriosCascada | null | undefined,
): string[] {
  const pasos = (cascada?.steps ?? []).map((p) => p.criterion_id);
  const referencia: readonly string[] = pasos.length ? pasos : ORDEN_EMBUDO_MOTOR;
  const rango = (id: string) => {
    const i = referencia.indexOf(id);
    if (i >= 0) return i;
    const j = (ORDEN_EMBUDO_MOTOR as readonly string[]).indexOf(id);
    return j >= 0 ? referencia.length + j : Number.POSITIVE_INFINITY;
  };
  return ids
    .map((id, llegada) => ({ id, llegada, r: rango(id) }))
    .sort((a, b) => (a.r === b.r ? a.llegada - b.llegada : a.r - b.r))
    .map((x) => x.id);
}

/**
 * Posición de un criterio en el embudo, para contar cuántos esperan detrás.
 * La composición se confirma como un solo criterio y ocupa el lugar de su
 * primer paso.
 */
export function posicionEnEmbudo(orden: readonly string[], criterioId: string): number {
  if (criterioId === "composicion") {
    const posiciones = PASOS_COMPOSICION.map((id) => orden.indexOf(id)).filter((i) => i >= 0);
    return posiciones.length ? Math.min(...posiciones) : -1;
  }
  return orden.indexOf(criterioId);
}
