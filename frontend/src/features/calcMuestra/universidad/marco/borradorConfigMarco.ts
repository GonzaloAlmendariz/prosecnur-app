import type { CalcMuestraWorkspaceAulasConfig } from "../../../../api/client";

/**
 * Decisiones del marco que viven en la configuración de aulas y no en
 * `criterios_seleccion`.
 *
 * Decisión de Gonzalo (2026-11-15): todo lo que cambia el marco pide
 * confirmar. Facultades que participan, jerarquía docente y particularidades
 * se guardaban al instante; ahora comparten el borrador que ya usaba la
 * composición y se confirman o descartan cada una por su lado. El motor no
 * cambia: son los mismos campos del workspace, escritos al confirmar.
 */
export const DECISIONES_CONFIG = {
  composicion: [
    "require_min_prevalence", "min_prevalence_pct",
    "require_faculty_prevalence", "min_faculty_prevalence_pct",
    "require_cycle_homogeneity", "min_cycle_homogeneity_pct",
  ],
  facultades_participan: ["excluded_faculties"],
  jerarquia_docente: ["teacher_type_orden"],
  particularidades: ["particularidades_decisiones"],
} as const satisfies Record<string, readonly (keyof CalcMuestraWorkspaceAulasConfig)[]>;

export type DecisionConfigId = keyof typeof DECISIONES_CONFIG;

export type BorradorConfig = Partial<CalcMuestraWorkspaceAulasConfig>;

export const DECISION_CONFIG_IDS = Object.keys(DECISIONES_CONFIG) as DecisionConfigId[];

export function esDecisionConfig(id: string): id is DecisionConfigId {
  return Object.prototype.hasOwnProperty.call(DECISIONES_CONFIG, id);
}

function clavesDe(id: DecisionConfigId): readonly string[] {
  return DECISIONES_CONFIG[id];
}

/** Qué decisiones quedan pendientes con este parche. */
export function decisionesPendientesDe(patch: BorradorConfig): DecisionConfigId[] {
  const claves = Object.keys(patch);
  return DECISION_CONFIG_IDS.filter((id) => clavesDe(id).some((k) => claves.includes(k)));
}

function separar(borrador: BorradorConfig, id: DecisionConfigId) {
  const propias = new Set(clavesDe(id));
  const patch: BorradorConfig = {};
  const resto: BorradorConfig = {};
  for (const [k, v] of Object.entries(borrador)) {
    if (propias.has(k)) (patch as Record<string, unknown>)[k] = v;
    else (resto as Record<string, unknown>)[k] = v;
  }
  return { patch, resto };
}

/** Lo que se escribe al confirmar una decisión y lo que sigue en borrador. */
export function confirmarDecisionConfig(
  borrador: BorradorConfig,
  id: DecisionConfigId,
): { patch: BorradorConfig; resto: BorradorConfig } {
  return separar(borrador, id);
}

/** El borrador sin la decisión descartada; las demás siguen como estaban. */
export function descartarDecisionConfig(borrador: BorradorConfig, id: DecisionConfigId): BorradorConfig {
  return separar(borrador, id).resto;
}
