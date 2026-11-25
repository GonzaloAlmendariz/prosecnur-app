/**
 * La meta única en la configuración (ver `../metaUnica.ts`): cuándo lo guardado
 * lo es y qué se guarda al elegirla en Modelo, Cuotas.
 */

import type { MonitoreoConfig, MonitoreoGoal } from "../../../../../api/client";
import { phoneQuotaGoalVariables } from "../../../core/cuotasTelefonicasComunes";
import { universoDeMetaUnica } from "../metaUnica";

type ConfigDeCuotas = Pick<MonitoreoConfig, "control_vars" | "goals" | "objetivo_total">;

/** Las metas que no reparten por una variable (sin filtro, o sólo por actor). */
function metasSinVariable(goals: readonly MonitoreoGoal[]): MonitoreoGoal[] {
  return goals.filter((goal) => phoneQuotaGoalVariables([goal]).length === 0);
}

/** La configuración guardada es de meta única. */
export function configEsMetaUnica(config: Partial<ConfigDeCuotas> | null | undefined): boolean {
  if (!config) return false;
  const objetivo = Number(config.objetivo_total);
  if (!Number.isFinite(objetivo) || objetivo <= 0) return false;
  if ((config.control_vars ?? []).some((nombre) => String(nombre ?? "").trim())) return false;
  return phoneQuotaGoalVariables(config.goals ?? []).length === 0;
}

/**
 * Lo que se guarda al pasar a meta única: sin eje y sin metas por variable,
 * con el objetivo total. `null` si el objetivo no es un número positivo: sin
 * él no hay meta que seguir.
 */
export function configDeMetaUnica(
  config: Pick<ConfigDeCuotas, "goals">,
  objetivo: number | null | undefined,
): ConfigDeCuotas | null {
  if (objetivo == null || !Number.isFinite(objetivo) || objetivo <= 0) return null;
  return { control_vars: [], goals: metasSinVariable(config.goals ?? []), objetivo_total: Math.round(objetivo) };
}

/** Cuántas metas por variable se pierden al pasar a meta única, para avisarlo antes de guardar. */
export function metasQueSeQuitan(goals: readonly MonitoreoGoal[]): number {
  return goals.length - metasSinVariable(goals).length;
}

/**
 * Lo que Modelo › Cuotas necesita de la meta única: si es lo guardado, el
 * universo que publica el corte, cuántas metas se quitan al usarla y cómo
 * guardarla. Vive aquí para que la página lo pase en una línea.
 */
export function metaUnicaDelEditor(
  config: ConfigDeCuotas,
  filasDeCuota: ReadonlyArray<Record<string, unknown>>,
  guardar: (patch: ConfigDeCuotas) => void,
) {
  return {
    metaUnica: {
      guardada: configEsMetaUnica(config),
      universo: universoDeMetaUnica(filasDeCuota),
      metasQueSeQuitan: metasQueSeQuitan(config.goals ?? []),
      usar: (objetivo: number | null) => {
        const patch = configDeMetaUnica(config, objetivo);
        if (patch) guardar(patch);
      },
    },
  };
}

export type MetaUnicaDelEditor = ReturnType<typeof metaUnicaDelEditor>["metaUnica"];
