// overview.ts — resumen de proyecto (Home mission-control).
// Extraído de client.ts (split por dominio, 2026-07). Los consumidores
// importan del barrel ./client; este módulo no cambia el contrato.

import { normalizarCampanasDelInicio, type CampanaMaterial } from "./materialCampanas";
import { apiFetch, handle, headers } from "./core";
import { rutaCanonicaDeModulo, slugCanonicoDeModulo, slugsCanonicosDeModulo } from "../lib/navegacion/aliasDeModulo";
import type { DisenoEstudioNextAction, DisenoEstudioProtocol, DisenoEstudioRisk, DisenoEstudioSource } from "./disenoEstudio";

// ============================================================================
// Resumen de proyecto (Home mission-control)
// ============================================================================

export type ProjectOverviewMaturityLevel = "new" | "in_progress";

export type ProjectOverviewMaturity = {
  level: ProjectOverviewMaturityLevel;
  has_any_work: boolean;
  readiness_score: number;
  ready_count: number;
  active_count: number;
  warning_count: number;
  pending_count: number;
  total_count: number;
};

export type ProjectOverviewMetrics = {
  bases_count: number;
  records_count: number;
  variables_count: number;
  sample_target_n: number;
  classroom_units_count: number;
  monitoring_sources_count: number;
  monitoring_family: string;
  monitoreo_last_cut: string;
};

export type ProjectOverviewFacts = {
  bitacora: {
    next_title: string;
    next_date: string;
    pending: number;
    total_tasks: number;
    /** Entradas del log de bitácora que el usuario registró (≠ tasks del cronograma). */
    entries_count: number;
    last_entry_at: string;
    last_entry_title: string;
    decisions_count: number;
    risks_count: number;
    blocks_count: number;
  };
  monitoreo: {
    family: string;
    has_snapshot: boolean;
    /** Denominador del avance: universo contactado (acreditación/telefónico) o respuestas (territorial). */
    collected: number;
    /** Numerador del avance: efectivas (acreditación/telefónico) o válidas (territorial/aulas). */
    valid: number;
    target: number;
    /** Avance % conocido, o -1 cuando no hay meta/dato. */
    avance_pct: number;
    alerts: number;
    /**
     * Vocabulario de la familia. El numerador y el denominador no significan lo
     * mismo entre familias (válidas sobre meta vs efectivas sobre universo), así
     * que la etiqueta viaja con el dato. `collected_label` describe a
     * `collected`. Opcionales por compatibilidad con payloads previos al fix.
     */
    valid_label?: string;
    collected_label?: string;
    avance_label?: string;
    /**
     * Cuotas por actor/segmento. El agregado orienta y es comparable entre
     * proyectos, pero esconde al que está parado: sin `lagging_actor`, un 65%
     * global no deja ver un actor al 1%. `-1` en `lagging_pct` = sin dato.
     */
    actors_count?: number;
    actors_done?: number;
    lagging_actor?: string;
    lagging_pct?: number;
    /** Lo que falta para las metas por grupo, sin compensar entre grupos. Solo cuando todos tienen meta. */
    faltan?: number;
    /** Casos por revisar con la definición de la insignia de Control. */
    por_revisar?: number;
  };
  calc: {
    macro_familia: string;
    /** "aulas" | "territorial" | "general". */
    mode: string;
    aulas_titulares: number;
    students_covered: number;
    faculties_count: number;
    territories_count: number;
    techniques_count: number;
    actors_count: number;
    /** Todos los públicos van con intención censal: el n operativo es la población a invitar. */
    censal?: boolean;
  };
  hojas: {
    phase: string;
    districts_count: number;
    n_objetivo: number;
    blocks_count: number;
    replacement_blocks_count: number;
    interviews_count: number;
    quota_assigned: number;
    from_pilot: boolean;
    /** ADR 0122 P2: `false` cuando el Planner dice que el estudio no hace hoja de ruta (conveniencia). */
    aplica?: boolean;
  };
  /** Fichas del plan de unidades. Un backend anterior al ADR 0108 la publicaba
      como `recopiladores`; `normalizeProjectOverview` la mueve aquí. */
  "material-campo": {
    total: number;
    titulares: number;
    with_link: number;
    without_link: number;
    faculties_count: number;
    eligible_total: number;
    /** Las campañas del módulo con su avance (ADR 0111 §9); ausente en un backend anterior. */
    campaigns?: CampanaMaterial[];
  };
  editor: {
    /** "" (desde cero) | "xlsform" (importado) | "surveymonkey" (traducido). */
    source_kind: string;
    questions_count: number;
    sections_count: number;
    catalogs_count: number;
    /** Instrumentos vinculados al estudio. El borrador del editor es uno de
        ellos, así que con varios `questions_count` no describe el estudio. */
    instruments_count?: number;
    /** Preguntas del borrador que tiene abierto el editor. Opcional: un backend
        anterior no lo manda. */
    draft_questions_count?: number;
    /** La cifra sale del instrumento vinculado y no del borrador del editor. */
    from_instrument?: boolean;
  };
  procesamiento?: {
    /** "unibase" | "multibase". */
    processing_mode: string;
    bases_count: number;
    /** Bases que ya tienen analítica. Las otras 4 fases son flags globales de
        sesión, no por base: no hay avance por base que reportar. */
    bases_con_analitica: number;
  };
  dashboard: {
    /** El tablero (ADR 0151), lo único que la tarjeta cuenta. Opcional: un backend anterior no lo trae. */
    tablero?: {
      revision: number;
      paginas: number;
      bloques: number;
      recorridos: number;
      filtros: number;
      enlaces: number;
      publicado_en: string;
      revision_publicada: number;
    };
  };
};

export type ProjectOverviewProject = {
  name: string;
  client: string;
  /** Código del estudio declarado en el Planner (ADR 0122). Ausente en backends viejos. */
  code?: string;
  project_file: string;
  /** Identificador del estudio dentro del `.pulso`; vacío si aún no tiene archivo. Un backend anterior no lo manda. */
  study_id?: string;
  has_project: boolean;
  processing_mode: string;
  saved_at: string;
};

export type ProjectOverview = {
  ok: true;
  schema: "project_overview_v1" | string;
  generated_at: string;
  project: ProjectOverviewProject;
  maturity: ProjectOverviewMaturity;
  metrics: ProjectOverviewMetrics;
  protocol: DisenoEstudioProtocol;
  facts: ProjectOverviewFacts;
  modules: DisenoEstudioSource[];
  /** Slugs de módulos agregados al proyecto, o null si nunca se curó
      (el frontend deriva un default desde el avance). */
  added_modules: string[] | null;
  next_actions: DisenoEstudioNextAction[];
  risks: DisenoEstudioRisk[];
};

/**
 * Lee los slugs y rutas de módulo con sus alias resueltos.
 *
 * Un backend o un proyecto anterior al ADR 0108 publica `recopiladores` como id
 * de módulo, en `added_modules`, en las rutas `/recopiladores…` y como clave
 * de `facts`. Se traducen
 * aquí, en la frontera, para que ningún consumidor vuelva a escribirlos. Las
 * listas que no llegan como arreglo se dejan vacías en vez de reventar el home.
 */
type FactsConClaveVieja = ProjectOverviewFacts & {
  recopiladores?: ProjectOverviewFacts["material-campo"];
};

/** Mueve el bloque `recopiladores` de un backend viejo a `material-campo`. */
function normalizeOverviewFacts(raw: ProjectOverviewFacts | undefined): ProjectOverviewFacts {
  if (!raw || typeof raw !== "object") return raw as unknown as ProjectOverviewFacts;
  const { recopiladores, ...resto } = raw as FactsConClaveVieja;
  const material = resto["material-campo"] ?? recopiladores;
  if (!material) return resto;
  const campaigns = normalizarCampanasDelInicio((material as { campaigns?: unknown }).campaigns);
  const { campaigns: _crudas, ...sinCampanas } = material;
  void _crudas;
  return { ...resto, "material-campo": campaigns ? { ...sinCampanas, campaigns } : sinCampanas };
}

export function normalizeProjectOverview(raw: ProjectOverview): ProjectOverview {
  const modules = Array.isArray(raw.modules) ? raw.modules : [];
  const nextActions = Array.isArray(raw.next_actions) ? raw.next_actions : [];
  const risks = Array.isArray(raw.risks) ? raw.risks : [];
  return {
    ...raw,
    facts: normalizeOverviewFacts(raw.facts),
    modules: modules.map((module) => ({
      ...module,
      id: slugCanonicoDeModulo(module.id),
      route: rutaCanonicaDeModulo(module.route),
    })),
    added_modules: Array.isArray(raw.added_modules)
      ? slugsCanonicosDeModulo(raw.added_modules.filter((slug): slug is string => typeof slug === "string"))
      : null,
    next_actions: nextActions.map((action) => ({ ...action, route: rutaCanonicaDeModulo(action.route) })),
    risks: risks.map((risk) => ({ ...risk, route: rutaCanonicaDeModulo(risk.route) })),
  };
}

export async function apiProjectOverview() {
  return normalizeProjectOverview(
    await handle<ProjectOverview>(
      await apiFetch("/api/project/overview", { headers: headers() }),
    ),
  );
}

export async function apiProjectModulesSet(modules: string[]) {
  return handle<{ ok: true; modules: string[] }>(
    await apiFetch("/api/project/modules", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ modules }),
    }),
  );
}
