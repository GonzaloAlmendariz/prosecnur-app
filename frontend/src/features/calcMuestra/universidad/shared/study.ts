import {
  type CalcMuestraComponente,
  type CalcMuestraEstrato,
  type CalcMuestraEstudio,
  type CalcMuestraWorkspace,
  type CalcMuestraWorkspaceAulasConfig,
  type CalcMuestraWorkspaceAulasSelector,
  type CalcMuestraWorkspaceAulasSizeGroup,
  type CalcMuestraWorkspaceEscenario,
} from "../../../../api/client";
import { normalizeCalcMuestraAlumnosPorChDecision } from "../../../../api/calcMuestraAlumnosPorCh";
import { calcNPreview, zFromConfidence } from "../../didactica/motorPreview";
import {
  DEFAULT_PARAMS,
  defaultComponente,
  naturalezaPara,
  origenPara,
  respaldoPara,
  roundUpTo,
  safeNumber,
  setTecnica,
  type ActiveDesk,
} from "../../sharedCore";
import {
  DEFAULT_UNIVERSITY_AULAS_CONFIG,
  DEFAULT_UNIVERSITY_AULAS_OBJECTIVE,
  DEFAULT_UNIVERSITY_PUBLICATION_CONFIG,
  ESCENARIOS_OPINION,
  UNIVERSITY_FACULTY_COMPONENT_ID,
  UNIVERSITY_REFERENCE_BASE_SCENARIO_DEFAULTS,
  UNIVERSITY_REFERENCE_FACULTY_SCENARIO_DEFAULTS,
  UNIVERSITY_REFERENCE_SUCCESS_RATE,
  UNIVERSITY_REQUIRED_VARIABLES,
  UNIVERSITY_SOURCE_BINDING_DEFAULTS,
  UNIVERSITY_TOTAL_COMPONENT_ID,
} from "./constants";
import { normalizeUniversityLabel } from "./format";
import type { ResumenEstAula } from "../../dominio";
import { estadisticoConglomeradoDe } from "../marco/estadisticoConglomerado";

export function normalizeAulasSelectorEngine(value: unknown): CalcMuestraWorkspaceAulasSelector {
  const raw = String(value ?? "").trim();
  if (raw === "local_pivotal_balanceado" || raw === "pool_controlado" || raw === "sistematico_pps" || raw === "estratificado_aleatorio" || raw === "manual_auditable") return raw;
  if (raw === "pps_balanceado") return "cube_balanceado";
  return "cube_balanceado";
}

/** Lista de patrones de texto: recorta, minusculiza y filtra vacíos; undefined usa el default. */
function normalizePatternList(raw: string[] | undefined, fallback: string[]): string[] {
  if (raw == null) return [...fallback];
  return raw.map((item) => String(item ?? "").trim().toLowerCase()).filter(Boolean);
}

/** Proporción 0..1 con clamp (umbrales de c7/c8). */
function normalizeProportion(raw: unknown, fallback: number): number {
  return Math.min(1, Math.max(0, safeNumber(raw, fallback)));
}

function normalizePositiveInteger(raw: unknown): number | undefined {
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 && value <= 2_147_483_647
    ? value
    : undefined;
}

export function normalizeAulasSizeGroups(raw: unknown): CalcMuestraWorkspaceAulasSizeGroup[] {
  if (!Array.isArray(raw)) return DEFAULT_UNIVERSITY_AULAS_CONFIG.grupos_tamano.map((group) => ({ ...group }));
  const groups = raw.flatMap((item, index) => {
    if (item == null || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const min = Math.max(0, Math.round(safeNumber(record.min, 0)));
    const parsedMax = safeNumber(record.max, Number.NaN);
    const max = Number.isFinite(parsedMax) && parsedMax > 0 ? Math.max(min, Math.round(parsedMax)) : null;
    const id = String(record.id ?? `G${index + 1}`).trim() || `G${index + 1}`;
    return [{ id, label: String(record.label ?? id), min, max, descripcion: String(record.descripcion ?? "") }];
  });
  return groups.length ? groups : DEFAULT_UNIVERSITY_AULAS_CONFIG.grupos_tamano.map((group) => ({ ...group }));
}

/** Mapa nivel-por-unidad: conserva solo entradas con rangos {min,max} numéricos. */
function normalizeNivelPorUnidad(
  raw: CalcMuestraWorkspaceAulasConfig["nivel_por_unidad"] | undefined,
): Record<string, Array<{ min: number; max: number }>> {
  if (raw == null || typeof raw !== "object") return {};
  const out: Record<string, Array<{ min: number; max: number }>> = {};
  for (const [unidad, rangos] of Object.entries(raw)) {
    if (!unidad.trim() || !Array.isArray(rangos)) continue;
    const limpios = rangos
      .filter((r): r is { min: number; max: number } =>
        r != null && typeof r === "object" && Number.isFinite(Number(r.min)) && Number.isFinite(Number(r.max)))
      .map((r) => ({ min: Math.round(Number(r.min)), max: Math.round(Number(r.max)) }));
    if (limpios.length) out[unidad] = limpios;
  }
  return out;
}

/**
 * Orden de jerarquía de tipos de docente (ADR 0035): claves canónicas de
 * categoría, rango ALTO→BAJO. Se conservan tal cual (trim, sin vacíos ni
 * duplicados) porque son claves autoritativas del catálogo — a diferencia de los
 * patrones por substring, NO se pasan a minúscula. Ausente/no-array ⇒ [].
 */
export function normalizeTeacherTypeOrden(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const key = String(item ?? "").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/** Mapa H9 de excepciones de tipo por unidad: conserva unidades con >= 1 patrón no vacío. */
function normalizeSessionExcepciones(
  raw: CalcMuestraWorkspaceAulasConfig["session_type_excepciones"] | undefined,
): Record<string, string[]> {
  if (raw == null || typeof raw !== "object") return {};
  const out: Record<string, string[]> = {};
  for (const [unidad, patrones] of Object.entries(raw)) {
    if (!unidad.trim() || !Array.isArray(patrones)) continue;
    const limpios = patrones.map((p) => String(p ?? "").trim().toLowerCase()).filter(Boolean);
    if (limpios.length) out[unidad] = limpios;
  }
  return out;
}

/**
 * Semilla de un estudio de aulas nuevo (P5 de la evaluación del 09-12-2026, aprobada por Gonzalo): antes todo
 * proyecto nacía con la misma semilla fija. Se sortea una vez por sesión y queda en la config al primer guardado;
 * la selección la registra en `selection.seed`. Una config que ya existe sin semilla conserva la de siempre, para
 * que sus corridas sigan siendo reproducibles.
 */
const SEMILLA_ESTUDIO_NUEVO = (() => {
  const buf = new Uint32Array(1);
  globalThis.crypto?.getRandomValues?.(buf);
  return (buf[0] % 2147483646) + 1 || DEFAULT_UNIVERSITY_AULAS_CONFIG.semilla;
})();

export function normalizeUniversityAulasConfig(config?: CalcMuestraWorkspace["aulas_config"] | null): CalcMuestraWorkspaceAulasConfig {
  const raw: Partial<CalcMuestraWorkspaceAulasConfig> = config ?? {};
  const semillaPorDefecto = config == null || Object.keys(config).length === 0 ? SEMILLA_ESTUDIO_NUEVO : DEFAULT_UNIVERSITY_AULAS_CONFIG.semilla;
  const {
    n_aulas: rawTarget,
    alumnos_por_ch_decision: rawAlumnosPorChDecision,
    ...rawWithoutTarget
  } = raw;
  const nAulas = normalizePositiveInteger(rawTarget);
  const alumnosPorChDecision = normalizeCalcMuestraAlumnosPorChDecision(rawAlumnosPorChDecision);
  const rawDecisionWasPresent = rawAlumnosPorChDecision != null;
  const selector = raw.selector ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.selector;
  const selectorEngine = normalizeAulasSelectorEngine(raw.selector_engine ?? selector);
  const acceptedConditions = (raw.accepted_conditions ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.accepted_conditions ?? ["regular"])
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
  return {
    ...DEFAULT_UNIVERSITY_AULAS_CONFIG,
    ...rawWithoutTarget,
    ...(nAulas == null ? {} : { n_aulas: nAulas }),
    ...(alumnosPorChDecision != null
      ? { alumnos_por_ch_decision: alumnosPorChDecision }
      : rawDecisionWasPresent
        // Fail-closed: una decisión presente pero inválida debe llegar a R
        // para producir 409; borrarla aquí reactivaría el path legacy.
        ? { alumnos_por_ch_decision: rawAlumnosPorChDecision }
        : {}),
    modalidad: raw.modalidad ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.modalidad,
    selector,
    selector_engine: selectorEngine,
    method_family: raw.method_family ?? (selectorEngine === "pool_controlado" ? "probability_with_operational_optimization" : "balanced_probability"),
    min_elegibles_aula: Math.max(1, Math.round(safeNumber(raw.min_elegibles_aula, DEFAULT_UNIVERSITY_AULAS_CONFIG.min_elegibles_aula))),
    accepted_conditions: acceptedConditions.length ? acceptedConditions : ["regular"],
    require_undergraduate: raw.require_undergraduate ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.require_undergraduate,
    require_adult: raw.require_adult ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.require_adult,
    min_age: Math.max(0, Math.round(safeNumber(raw.min_age, DEFAULT_UNIVERSITY_AULAS_CONFIG.min_age))),
    require_in_person: raw.require_in_person ?? (raw.modalidad ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.modalidad) !== "online_controlado",
    exclude_session_patterns: normalizePatternList(raw.exclude_session_patterns, DEFAULT_UNIVERSITY_AULAS_CONFIG.exclude_session_patterns ?? []),
    exclude_modality_patterns: normalizePatternList(raw.exclude_modality_patterns, DEFAULT_UNIVERSITY_AULAS_CONFIG.exclude_modality_patterns ?? []),
    exclude_level_patterns: normalizePatternList(raw.exclude_level_patterns, DEFAULT_UNIVERSITY_AULAS_CONFIG.exclude_level_patterns ?? []),
    // NO usa `normalizePatternList`: ese normalizador pasa a minusculas porque
    // sirve para patrones de texto («virtual», «posgrado»). El nombre de una
    // facultad no es un patron, es un nombre propio, y el usuario tiene que
    // leerlo tal como lo escribio. La comparacion la hace el motor, que ya
    // normaliza acentos y mayusculas por su cuenta.
    excluded_faculties: Array.isArray(raw.excluded_faculties)
      ? raw.excluded_faculties.map((x) => String(x).trim()).filter((x) => x.length > 0)
      : (DEFAULT_UNIVERSITY_AULAS_CONFIG.excluded_faculties ?? []),
    // Criterios nuevos del marco (espejo calc_muestra_aulas_config_v1): nacen apagados.
    require_stable_teacher: raw.require_stable_teacher ?? false,
    accepted_teacher_type_patterns: normalizePatternList(
      raw.accepted_teacher_type_patterns,
      DEFAULT_UNIVERSITY_AULAS_CONFIG.accepted_teacher_type_patterns ?? ["contratado", "ordinario"],
    ),
    // H7: criterio de pregrado sobre la columna de formación real.
    accepted_formation_patterns: normalizePatternList(
      raw.accepted_formation_patterns,
      DEFAULT_UNIVERSITY_AULAS_CONFIG.accepted_formation_patterns ?? ["pregrado"],
    ),
    // ADR 0035: orden de jerarquía de tipos de docente (claves canónicas del
    // catálogo, rango ALTO→BAJO). Se preserva tal cual (dedup, sin vacíos); vacío
    // ⇒ el motor aplica su default. No se fuerza minúscula: son claves autoritativas.
    teacher_type_orden: normalizeTeacherTypeOrden(raw.teacher_type_orden),
    nivel_por_unidad: normalizeNivelPorUnidad(raw.nivel_por_unidad),
    // H9: excepciones de tipo de sesión por unidad.
    session_type_excepciones: normalizeSessionExcepciones(raw.session_type_excepciones),
    accepted_campuses: normalizePatternList(raw.accepted_campuses, DEFAULT_UNIVERSITY_AULAS_CONFIG.accepted_campuses ?? []),
    min_prevalence_pct: normalizeProportion(raw.min_prevalence_pct, 0.8),
    min_cycle_homogeneity_pct: normalizeProportion(raw.min_cycle_homogeneity_pct, 0.8),
    usar_grupos_tamano: raw.usar_grupos_tamano ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.usar_grupos_tamano,
    grupos_tamano: normalizeAulasSizeGroups(raw.grupos_tamano),
    estratos_selector: raw.estratos_selector?.length ? raw.estratos_selector : DEFAULT_UNIVERSITY_AULAS_CONFIG.estratos_selector,
    balance_vars: raw.balance_vars?.length ? raw.balance_vars : DEFAULT_UNIVERSITY_AULAS_CONFIG.balance_vars,
    spread_vars: raw.spread_vars?.length ? raw.spread_vars : DEFAULT_UNIVERSITY_AULAS_CONFIG.spread_vars,
    candidate_pool_size: Math.max(1, Math.round(safeNumber(raw.candidate_pool_size, DEFAULT_UNIVERSITY_AULAS_CONFIG.candidate_pool_size))),
    simulation_runs: Math.max(0, Math.round(safeNumber(raw.simulation_runs, DEFAULT_UNIVERSITY_AULAS_CONFIG.simulation_runs))),
    mos_strategy: raw.mos_strategy ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.mos_strategy,
    coordination_mode: raw.coordination_mode ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.coordination_mode,
    replacement_depth_strategy: raw.replacement_depth_strategy ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.replacement_depth_strategy,
    min_replacements_per_titular: Math.max(0, Math.round(safeNumber(raw.min_replacements_per_titular, DEFAULT_UNIVERSITY_AULAS_CONFIG.min_replacements_per_titular))),
    max_replacements_per_titular: Math.max(0, Math.round(safeNumber(raw.max_replacements_per_titular, DEFAULT_UNIVERSITY_AULAS_CONFIG.max_replacements_per_titular))),
    extra_pool_policy: raw.extra_pool_policy ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.extra_pool_policy,
    replacement_equivalence_vars: raw.replacement_equivalence_vars?.length ? raw.replacement_equivalence_vars : DEFAULT_UNIVERSITY_AULAS_CONFIG.replacement_equivalence_vars,
    replacement_score_weights: raw.replacement_score_weights ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.replacement_score_weights,
    bolsas_reemplazo: Math.max(0, Math.round(safeNumber(raw.bolsas_reemplazo, DEFAULT_UNIVERSITY_AULAS_CONFIG.bolsas_reemplazo))),
    aulas_extra_operativas_default: Math.max(0, Math.round(safeNumber(raw.aulas_extra_operativas_default, DEFAULT_UNIVERSITY_AULAS_CONFIG.aulas_extra_operativas_default))),
    penalizacion_repetidos: Math.max(0, safeNumber(raw.penalizacion_repetidos, DEFAULT_UNIVERSITY_AULAS_CONFIG.penalizacion_repetidos)),
    pps_weight: Math.max(0, safeNumber(raw.pps_weight, DEFAULT_UNIVERSITY_AULAS_CONFIG.pps_weight)),
    coverage_weight: Math.max(0, safeNumber(raw.coverage_weight, DEFAULT_UNIVERSITY_AULAS_CONFIG.coverage_weight)),
    monte_carlo_n: Math.max(0, Math.round(safeNumber(raw.monte_carlo_n, DEFAULT_UNIVERSITY_AULAS_CONFIG.monte_carlo_n))),
    semilla: Math.round(safeNumber(raw.semilla, semillaPorDefecto)),
    objective: raw.objective ?? DEFAULT_UNIVERSITY_AULAS_OBJECTIVE,
    notas_metodologicas: raw.notas_metodologicas ?? DEFAULT_UNIVERSITY_AULAS_CONFIG.notas_metodologicas,
  };
}

export type UniversityAulasScenario = "e1" | "e2";

export function universityAulasScenario(workspace: CalcMuestraWorkspace): UniversityAulasScenario {
  return workspace.motor_recorrido?.decisiones?.escenario === "e2" ? "e2" : "e1";
}

/**
 * Componente autoritativo del escenario persistido. La ausencia del actor
 * esperado es un estado pendiente: nunca se cae al otro componente.
 */
export function universityComponentForScenario(
  componentes: readonly CalcMuestraComponente[],
  workspace: CalcMuestraWorkspace,
): CalcMuestraComponente | undefined {
  const actorId = universityAulasScenario(workspace) === "e2"
    ? UNIVERSITY_FACULTY_COMPONENT_ID
    : UNIVERSITY_TOTAL_COMPONENT_ID;
  return componentes.find((component) => component.actor_id === actorId);
}

/** Materializa sin recalcular el objetivo titular publicado por R. */
export function materializeUniversityAulasTarget({
  workspace,
  escenario,
  totalComp,
  facultyComp,
}: {
  workspace: CalcMuestraWorkspace;
  escenario: UniversityAulasScenario;
  totalComp: CalcMuestraComponente;
  facultyComp: CalcMuestraComponente;
}): CalcMuestraWorkspace {
  const selected = escenario === "e2" ? facultyComp : totalComp;
  const target = hasUsefulResult(selected)
    ? normalizePositiveInteger(selected.resultado?.aulas_base_total)
    : undefined;
  const { n_aulas: _staleTarget, ...configWithoutTarget } = normalizeUniversityAulasConfig(workspace.aulas_config);
  return {
    ...workspace,
    aulas_config: target == null
      ? configWithoutTarget
      : { ...configWithoutTarget, n_aulas: target },
  };
}

/**
 * Mantiene `aulas_config.n_aulas` alineado con el escenario y los resultados
 * del engine. También elimina el target si falta cualquiera de los resultados
 * necesarios para acreditar el handoff; así guardar/reabrir no revive cifras
 * de un cálculo anterior.
 *
 * Si el target ya está donde debe, devuelve el MISMO workspace: normalizar el
 * resto de `aulas_config` aquí convertía cada apertura en una escritura (R
 * sirve `{}` vacío como `[]` y omite defaults), y el proyecto quedaba «sin
 * guardar» sin que nadie tocara nada.
 */
export function reconcileUniversityAulasTarget(
  workspace: CalcMuestraWorkspace,
  componentes: readonly CalcMuestraComponente[],
): CalcMuestraWorkspace {
  const selected = universityComponentForScenario(componentes, workspace);
  const target = selected && hasUsefulResult(selected)
    ? normalizePositiveInteger(selected.resultado?.aulas_base_total)
    : undefined;
  const actual = (workspace.aulas_config as { n_aulas?: unknown } | undefined)?.n_aulas;
  if (actual === target || (actual == null && target == null)) return workspace;
  const { n_aulas: _staleTarget, ...configWithoutTarget } = normalizeUniversityAulasConfig(workspace.aulas_config);
  return {
    ...workspace,
    aulas_config: target == null
      ? configWithoutTarget
      : { ...configWithoutTarget, n_aulas: target },
  };
}

/** Un plan confirmado nunca es publicable sin target seleccionado vigente. */
export function universityAulasTargetInvalidatesPlan(
  current: CalcMuestraWorkspace,
  next: CalcMuestraWorkspace,
): boolean {
  const currentTarget = normalizePositiveInteger(current.aulas_config?.n_aulas) ?? 0;
  const nextTarget = normalizePositiveInteger(next.aulas_config?.n_aulas) ?? 0;
  return nextTarget <= 0 || currentTarget !== nextTarget;
}

/**
 * Bloque `filters` legacy del payload de construcción de marco (§ADR 0035, §4.1.1).
 *
 * Cuando la suite `criterios_seleccion` está INACTIVA (el académico aún no ha
 * definido ningún criterio) NO se asume ninguna restricción: todos los flags
 * viajan PERMISIVOS ⇒ el backend garantiza "incluir todo" el universo único de
 * la base. `normalizeUniversityAulasConfig` siempre rellena estos campos con sus
 * defaults (pregrado/regular/≥18/docente estable), así que sin este corte el
 * build filtraría en silencio pese a que el usuario no eligió nada. El único
 * umbral ESTRUCTURAL que se conserva es `min_eligible_per_class`.
 *
 * Con la suite ACTIVA el motor R gobierna la selección y neutraliza estos flags
 * legacy; se envían los valores del config tal como estaban (comportamiento
 * previo intacto). Los opcionales c7/c8 provienen del Motor/Recorrido, no del
 * config, y solo aplican con la suite activa.
 */
export function filtrosLegacyPayload(
  config: CalcMuestraWorkspaceAulasConfig,
  suiteActiva: boolean,
  opcionales: { c7: boolean; c8: boolean },
): Record<string, unknown> {
  if (!suiteActiva) {
    return {
      require_undergraduate: false,
      require_adult: false,
      min_age: config.min_age ?? 18,
      require_in_person: false,
      accepted_conditions: [],
      min_eligible_per_class: config.min_elegibles_aula,
      exclude_session_patterns: [],
      exclude_modality_patterns: [],
      exclude_level_patterns: [],
      // La exclusión por diseño NO se apaga con la suite: si el estudio dice
      // que una facultad no participa, no participa.
      excluded_faculties: config.excluded_faculties ?? [],
      session_type_excepciones: {},
      require_stable_teacher: false,
      accepted_teacher_type_patterns: [],
      accepted_formation_patterns: [],
      nivel_por_unidad: {},
      accepted_campuses: [],
      require_min_prevalence: false,
      min_prevalence_pct: config.min_prevalence_pct ?? 0.8,
      require_faculty_prevalence: false,
      min_faculty_prevalence_pct: config.min_faculty_prevalence_pct ?? 0.8,
      require_cycle_homogeneity: false,
      min_cycle_homogeneity_pct: config.min_cycle_homogeneity_pct ?? 0.8,
    };
  }
  return {
    require_undergraduate: config.require_undergraduate ?? false,
    require_adult: config.require_adult ?? false,
    min_age: config.min_age ?? 18,
    require_in_person: config.require_in_person ?? false,
    accepted_conditions: config.accepted_conditions?.length ? config.accepted_conditions : [],
    min_eligible_per_class: config.min_elegibles_aula,
    exclude_session_patterns: config.exclude_session_patterns ?? [],
    exclude_modality_patterns: config.exclude_modality_patterns,
    exclude_level_patterns: config.exclude_level_patterns,
    excluded_faculties: config.excluded_faculties ?? [],
    // H9: excepciones de tipo de sesión por unidad (viaja junto a los patrones que exime).
    session_type_excepciones: config.session_type_excepciones ?? {},
    require_stable_teacher: config.require_stable_teacher ?? false,
    accepted_teacher_type_patterns: config.accepted_teacher_type_patterns ?? ["contratado", "ordinario"],
    // H7: criterio de pregrado sobre la columna de formación real de la base.
    accepted_formation_patterns: config.accepted_formation_patterns ?? ["pregrado"],
    nivel_por_unidad: config.nivel_por_unidad ?? {},
    accepted_campuses: config.accepted_campuses ?? [],
    require_min_prevalence: (config.require_min_prevalence ?? false) || opcionales.c7,
    min_prevalence_pct: config.min_prevalence_pct ?? 0.8,
    // Criterio 8 · paso 1 (misma facultad del curso): lo gobierna la tarjeta de
    // criterios (aulas_config); no tiene opcional legacy en el Motor.
    require_faculty_prevalence: config.require_faculty_prevalence ?? false,
    min_faculty_prevalence_pct: config.min_faculty_prevalence_pct ?? 0.8,
    // Criterio 8 · paso 2 (mismo nivel del curso): tarjeta de criterios ∪ el
    // opcional c8 del Motor/Recorrido (cualquiera de los dos lo activa).
    require_cycle_homogeneity: (config.require_cycle_homogeneity ?? false) || opcionales.c8,
    min_cycle_homogeneity_pct: config.min_cycle_homogeneity_pct ?? 0.8,
  };
}

export function universityFacultyError(N: number) {
  if (N > 1000) return 0.05;
  if (N >= 300) return 0.07;
  return 0.10;
}

export function universityFacultyConfidence(N: number) {
  return N < 300 ? 0.90 : 0.95;
}

// zFromConfidence viene de didactica/motorPreview: réplica exacta del qnorm
// del motor R (AS241), verificada por el test de paridad TS↔R.

export function defaultTitleFor(mode: ActiveDesk) {
  if (mode === "acreditacion") return "Diseño muestral multiactor";
  if (mode === "opinion_universitaria") return "Muestra de cursos-horario";
  return "Diseño muestral desde marco disponible";
}

/**
 * Workspace por defecto de la mesa universitaria. Única fuente compartida entre
 * el arranque de mesa del monolito (workspaceFor) y UniversidadDesk, que lo usa
 * como base cuando el workspace persistido aún no declara frame_mode.
 */
export function universityDefaultWorkspace(): CalcMuestraWorkspace {
  return {
    version: 2,
    frame_mode: "opinion_universitaria",
    marco_disponible: "Matrícula por facultad y sexo",
    fuente_marco: "Matrícula institucional",
    unidad_observacion: "Estudiante matriculado",
    unidad_muestreo: "",
    variables_control: [
      { id: "facultad", label: "Facultad", tipo: "estrato", disponible: true, notas: "" },
      { id: "sexo", label: "Sexo", tipo: "cuota", disponible: true, notas: "" },
    ],
    escenarios: ESCENARIOS_OPINION,
    aulas_config: DEFAULT_UNIVERSITY_AULAS_CONFIG,
    source_mode: "base_madre",
    source_bindings: UNIVERSITY_SOURCE_BINDING_DEFAULTS.base_madre,
    variable_mappings: UNIVERSITY_REQUIRED_VARIABLES,
    category_mappings: [],
    publication_config: DEFAULT_UNIVERSITY_PUBLICATION_CONFIG,
    notas_diseno:
      "Propuesta A: representatividad a nivel universidad. Propuesta B: representatividad a nivel facultad.",
  };
}

// calcNFormulaPreview y calcEPreview viven en didactica/motorPreview (una sola
// fuente de verdad para la vista previa TS; la cifra definitiva sale del motor
// R vía /api/calc-muestra/explicar o /calcular).
export const calcNFormulaPreview = calcNPreview;

export function calcFacultyIndependentPreview(comp: CalcMuestraComponente) {
  const p = comp.parametros;
  const rows = (comp.marco.estratos ?? []).map((e) => {
    const pEstrato = e.p_facultad == null ? p.p : safeNumber(e.p_facultad, p.p);
    const zEstrato = safeNumber(e.z_facultad, zFromConfidence(e.confianza_facultad, p.z));
    const n = calcNFormulaPreview(safeNumber(e.N), pEstrato, zEstrato, safeNumber(e.e_facultad, p.e), p.deff) ?? 0;
    return { estrato: e.label, N: safeNumber(e.N), n };
  });
  const total = rows.reduce((sum, row) => sum + row.n, 0);
  return { total: total || null, rows };
}

export function withUniversityEstratoDefaults(estratos: CalcMuestraEstrato[] = [], kind: "universidad" | "facultad" = "universidad") {
  const auditMap = kind === "facultad" ? UNIVERSITY_REFERENCE_FACULTY_SCENARIO_DEFAULTS : UNIVERSITY_REFERENCE_BASE_SCENARIO_DEFAULTS;
  return estratos.map((e) => ({
    ...e,
    sub_a_label: e.sub_a_label || "Mujeres",
    sub_b_label: e.sub_b_label || "Hombres",
    e_facultad: safeNumber(e.e_facultad, universityFacultyError(safeNumber(e.N))),
    confianza_facultad: safeNumber(e.confianza_facultad, universityFacultyConfidence(safeNumber(e.N))),
    p_facultad: e.p_facultad == null
      ? UNIVERSITY_REFERENCE_SUCCESS_RATE[e.label.toUpperCase()] ?? UNIVERSITY_REFERENCE_SUCCESS_RATE[normalizeUniversityLabel(e.label)] ?? 0.5
      : safeNumber(e.p_facultad, UNIVERSITY_REFERENCE_SUCCESS_RATE[e.label.toUpperCase()] ?? UNIVERSITY_REFERENCE_SUCCESS_RATE[normalizeUniversityLabel(e.label)] ?? 0.5),
    // Los defaults de auditoría NO inyectan DECISIONES (cuota_fija,
    // sobremuestra_fija, aulas_base_fijas): son la réplica 2025 del proyecto
    // canónico y espolvorearlos sobre cualquier estudio contaminaba el modelo
    // en memoria — 12 «fijaciones fantasma» que ninguna superficie podía
    // explicar (Gonzalo, 2026-08-19: «no entiendo esas doce fijaciones»).
    // Solo pasan los parámetros de precisión; las decisiones son del estudio.
    ...(({ cuota_fija, sobremuestra_fija, aulas_base_fijas, ...resto }) => resto)(
      auditMap[normalizeUniversityLabel(e.label)] ?? {},
    ),
    aulas_extra_operativas: e.aulas_extra_operativas == null
      ? auditMap[normalizeUniversityLabel(e.label)]?.aulas_extra_operativas ?? 1
      : Math.max(0, Math.round(safeNumber(e.aulas_extra_operativas, 1))),
  }));
}

export function makeUniversityComponent(
  base: CalcMuestraComponente,
  kind: "universidad" | "facultad",
): CalcMuestraComponente {
  const escenario = kind === "universidad" ? ESCENARIOS_OPINION[0] : ESCENARIOS_OPINION[1];
  const actorId = kind === "universidad" ? UNIVERSITY_TOTAL_COMPONENT_ID : UNIVERSITY_FACULTY_COMPONENT_ID;
  const existingNew = base.actor_id === actorId;
  const techniqueBase: CalcMuestraComponente = base.tecnica === escenario.tecnica
    ? {
        ...base,
        tecnica: escenario.tecnica,
        naturaleza: naturalezaPara(escenario.tecnica),
        origen_tamano: origenPara(escenario.tecnica),
        nivel_respaldo: respaldoPara(escenario.tecnica),
      }
    : setTecnica(base, escenario.tecnica);
  return {
    ...techniqueBase,
    id: existingNew ? base.id : kind === "universidad" ? base.id : `${base.id}-fac`,
    actor: kind === "universidad"
      ? "Muestra con representatividad a nivel universidad"
      : "Muestra con representatividad a nivel facultad",
    actor_id: actorId,
    actor_categoria: "otros",
    canal_recojo: "aula_qr",
    parametros: existingNew
      ? { ...DEFAULT_PARAMS, ...escenario.parametros, ...base.parametros }
      : { ...base.parametros, ...escenario.parametros },
    marco: {
      ...base.marco,
      estado: base.marco.estado === "no_definido" ? "validado" : base.marco.estado,
      estratos: withUniversityEstratoDefaults(base.marco.estratos ?? [], kind),
    },
    meta: {
      ...base.meta,
      tipo: "objetivo",
      valor: existingNew ? safeNumber(base.meta.valor) : 0,
      variable_control: "facultad_sexo",
    },
    resultado: existingNew ? base.resultado ?? null : null,
  };
}

/**
 * Los campos del estrato que son DECISIÓN del analista sobre UN componente, no
 * dato del marco. Viajan dentro del mismo objeto que se comparte, así que hay
 * que devolvérselos a su dueño después de repartir el marco.
 */
const DECISIONES_POR_COMPONENTE = [
  "cuota_fija",
  "sobremuestra_fija",
  "aulas_base_fijas",
  "aulas_base_origen",
  "aulas_base_nota",
  "aulas_extra_operativas",
] as const;

/**
 * El marco compartido, pero con las decisiones propias del componente puestas
 * de vuelta estrato por estrato.
 *
 * `universityComponents` reparte UN solo marco a los dos componentes porque N,
 * divisores y tau son dato compartido. El problema es que `aulas_base_fijas` y
 * sus hermanas viajan dentro de ese mismo objeto siendo decisiones de UN dueño:
 * repartir el marco entero se las lleva puestas.
 *
 * Medido en la app el 2026-08-27 con HSVG26ULT: el componente de facultad tenía
 * quince fijaciones que sumaban 175 y el de universidad ninguna. «Recalcular
 * muestra» —que pasa por `prepareUniversityStudyForCalculation` y persiste lo
 * que sale— dejaba el de facultad con CERO y el objetivo saltaba de 175 a 294.
 *
 * Emparejar por `label` y no por posición: los dos componentes comparten el
 * marco, así que traen las mismas facultades, pero un emparejamiento posicional
 * ataría la corrección a un orden que nadie garantiza.
 */
function conDecisionesPropias(
  marco: CalcMuestraComponente["marco"],
  propio: CalcMuestraComponente | undefined,
): CalcMuestraComponente["marco"] {
  const estratosPropios = propio?.marco?.estratos;
  if (!estratosPropios?.length || !marco.estratos?.length) return marco;
  const porLabel = new Map(estratosPropios.map((e) => [String(e.label ?? ""), e]));
  return {
    ...marco,
    estratos: marco.estratos.map((e) => {
      const mio = porLabel.get(String(e.label ?? ""));
      if (!mio) return e;
      const devueltas: Record<string, unknown> = {};
      for (const campo of DECISIONES_POR_COMPONENTE) {
        const valor = (mio as Record<string, unknown>)[campo];
        if (valor !== undefined) devueltas[campo] = valor;
      }
      return { ...e, ...devueltas };
    }),
  };
}

export function universityComponents(componentes: CalcMuestraComponente[]) {
  const totalExisting = componentes.find((c) => c.actor_id === UNIVERSITY_TOTAL_COMPONENT_ID);
  const facultyExisting = componentes.find((c) => c.actor_id === UNIVERSITY_FACULTY_COMPONENT_ID);
  const legacy = componentes.find((c) => c.actor_id === "estudiantes") ?? componentes[0];
  const base = legacy ?? defaultComponente({
    actor: "Estudiantes pregrado",
    actor_id: "estudiantes",
    actor_categoria: "estudiantes",
    canal_recojo: "aula_qr",
    tecnica: "prob_conglomerado_multietapico",
  });
  const sharedMarco =
    (totalExisting?.marco.estratos?.length ? totalExisting.marco : null) ??
    (facultyExisting?.marco.estratos?.length ? facultyExisting.marco : null) ??
    base.marco;
  const total = makeUniversityComponent(
    { ...(totalExisting ?? base), marco: conDecisionesPropias(sharedMarco, totalExisting) },
    "universidad",
  );
  const faculty = makeUniversityComponent(
    { ...(facultyExisting ?? base), marco: conDecisionesPropias(sharedMarco, facultyExisting) },
    "facultad",
  );
  return [total, faculty] as const;
}

export function universityWorkspace(workspace: CalcMuestraWorkspace, total: CalcMuestraComponente, faculty: CalcMuestraComponente): CalcMuestraWorkspace {
  const byId = new Map((workspace.escenarios.length ? workspace.escenarios : ESCENARIOS_OPINION).map((e) => [e.id, e]));
  return {
    ...workspace,
    aulas_config: normalizeUniversityAulasConfig(workspace.aulas_config),
    escenarios: ESCENARIOS_OPINION.map((base) => {
      const current = byId.get(base.id);
      const component_id = base.id === "total-universidad" ? total.id : faculty.id;
      return {
        ...base,
        ...(current ?? {}),
        component_id,
        incluir_reporte: current?.incluir_reporte ?? base.incluir_reporte,
        redondeo_multiplo: current?.redondeo_multiplo ?? base.redondeo_multiplo,
      };
    }),
  };
}

export function componentFormulaBase(comp: CalcMuestraComponente) {
  if (comp.tecnica === "prob_estratificado_independiente") {
    return calcFacultyIndependentPreview(comp).total;
  }
  return calcNFormulaPreview(comp.marco.marco_validado, comp.parametros.p, comp.parametros.z, comp.parametros.e, comp.parametros.deff);
}

export function componentRoundedTarget(comp: CalcMuestraComponente, escenario?: CalcMuestraWorkspaceEscenario) {
  const formula = componentFormulaBase(comp);
  return roundUpTo(formula, escenario?.redondeo_multiplo ?? 100);
}

export function scenarioTarget(escenario: CalcMuestraWorkspaceEscenario) {
  const explicit = safeNumber(escenario.parametros.n_minimo_estrato);
  return explicit > 0 ? explicit : 0;
}

/**
 * `resumen` es el estadístico elegido en el Recorrido. Se traduce y se escribe
 * en `parametros.estadistico_conglomerado` de los dos componentes: el motor
 * tiene ese ajuste desde siempre y nadie lo escribía, así que calculaba con la
 * media aunque la pantalla dijera otra cosa. Omitirlo deja el parámetro como
 * esté, que es lo que quieren los llamadores que no conocen el Recorrido.
 */
export function prepareUniversityStudyForCalculation(
  estudio: CalcMuestraEstudio,
  workspace: CalcMuestraWorkspace,
  resumen?: ResumenEstAula,
): CalcMuestraEstudio {
  const [rawTotal, rawFaculty] = universityComponents(estudio.componentes);
  const nextWorkspace = universityWorkspace(workspace, rawTotal, rawFaculty);
  const totalScenario = nextWorkspace.escenarios.find((e) => e.component_id === rawTotal.id);
  const facultyScenario = nextWorkspace.escenarios.find((e) => e.component_id === rawFaculty.id);
  const totalRounded = scenarioTarget(totalScenario ?? ESCENARIOS_OPINION[0]) || componentRoundedTarget(rawTotal, totalScenario);
  const facultyRounded = scenarioTarget(facultyScenario ?? ESCENARIOS_OPINION[1]) || componentRoundedTarget(rawFaculty, facultyScenario);
  const total = totalRounded && safeNumber(rawTotal.meta.valor) <= 0
    ? { ...rawTotal, meta: { ...rawTotal.meta, valor: totalRounded } }
    : rawTotal;
  const faculty = facultyRounded && safeNumber(rawFaculty.meta.valor) <= 0
    ? { ...rawFaculty, meta: { ...rawFaculty.meta, valor: facultyRounded } }
    : rawFaculty;
  const conEstadistico = (comp: CalcMuestraComponente): CalcMuestraComponente =>
    resumen == null
      ? comp
      : {
          ...comp,
          parametros: { ...comp.parametros, estadistico_conglomerado: estadisticoConglomeradoDe(resumen) },
        };
  const totalFinal = conEstadistico(total);
  const facultyFinal = conEstadistico(faculty);
  return {
    ...estudio,
    componentes: [totalFinal, facultyFinal],
    workspace: universityWorkspace(nextWorkspace, totalFinal, facultyFinal),
  };
}

export function hasUsefulResult(comp: CalcMuestraComponente) {
  return !!comp.resultado && safeNumber(comp.resultado.n_objetivo, 0) > 0;
}

/** Etiqueta corta del escenario según el componente (universidad/facultad). */
export function proposalShortLabel(comp: CalcMuestraComponente) {
  return comp.actor_id === UNIVERSITY_FACULTY_COMPONENT_ID ? "Nivel facultad" : "Nivel universidad";
}

/** Aulas extra operativas: por estrato si están fijadas, si no default × celdas. */
export function estimateOperationalExtra(estratos: CalcMuestraEstrato[], config: CalcMuestraWorkspaceAulasConfig) {
  const fromEstratos = estratos.reduce((sum, e) => sum + safeNumber(e.aulas_extra_operativas, 0), 0);
  if (fromEstratos > 0) return fromEstratos;
  const cells = Math.max(1, estratos.filter((e) => safeNumber(e.N) > 0).length);
  return cells * config.aulas_extra_operativas_default;
}

/**
 * Filas de distribución por facultad (cuota, sexo, error y p usados) a partir
 * de la distribución VALIDADA del motor (`resultado.distribucion_estratos` +
 * `distribucion_sub`). Sin resultado del motor devuelve [].
 */
/**
 * El nombre legible de una categoría de sexo, o el código tal cual.
 *
 * El marco NO guarda «Mujeres» y «Hombres»: guarda el valor que trae la base
 * —«M», «F», «Masculino»…— y `sub_a` es, por construcción, **la categoría más
 * frecuente de la población**, no un sexo fijo (ver `universityFrameFromRows`:
 * `sexosOrdenados[0]`).
 *
 * Lo que no se reconoce se devuelve entero: inventarle un sexo a un código
 * desconocido es peor que enseñarlo.
 */
export function etiquetaDeSexo(codigo: string | null | undefined): string {
  const v = String(codigo ?? "").trim();
  if (!v) return "";
  const k = v.toLowerCase();
  if (k === "f" || k.startsWith("fem") || k.startsWith("muj")) return "Mujeres";
  if (k === "m" || k.startsWith("mas") || k.startsWith("hom") || k.startsWith("var")) return "Hombres";
  return v;
}

export function universityDistributionRows(comp: CalcMuestraComponente) {
  const estratos = comp.marco.estratos ?? [];
  const subs = comp.resultado?.distribucion_sub ?? [];
  return (comp.resultado?.distribucion_estratos ?? []).map((row) => {
    const marcoRow = estratos.find((e) => e.label === row.estrato);
    // **`sub_a` NO es «Mujeres»: es la categoría más frecuente de la
    // población.** Lo fija `universityFrameFromRows` ordenando por frecuencia,
    // así que en un estudio de mayoría masculina `sub_a` vale «M».
    //
    // Esta función buscaba `sub_a_label ?? "Mujeres"` y devolvía ese número en
    // el campo `mujeres`, que la tabla pinta bajo un encabezado fijo
    // «Mujeres». Medido en HSVG2026 el 2026-08-23: el marco declara
    // `sub_a_label = "M"`, la distribución da ARQUITECTURA M=40 y F=85, y la
    // tabla enseñaba «Mujeres 40 · Hombres 85». Las dos columnas invertidas,
    // en la tabla de cuotas que se marca «Incluir en reporte».
    //
    // Ahora se resuelve cada subgrupo por lo que ES —su etiqueta normalizada—
    // y no por la posición que ocupa.
    const porSexo = (sexo: "Mujeres" | "Hombres") =>
      subs.find((s) => s.estrato === row.estrato && etiquetaDeSexo(s.sub) === sexo);
    const subA = porSexo("Mujeres");
    const subB = porSexo("Hombres");
    return {
      facultad: row.estrato,
      N: safeNumber(row.N),
      error: comp.tecnica === "prob_estratificado_independiente"
        ? safeNumber(marcoRow?.e_facultad, row.precision_e ?? comp.parametros.e)
        : comp.parametros.e,
      p: comp.tecnica === "prob_estratificado_independiente"
        ? safeNumber(row.p_e ?? marcoRow?.p_facultad, comp.parametros.p)
        : comp.parametros.p,
      mujeres: safeNumber(subA?.n),
      hombres: safeNumber(subB?.n),
      n: safeNumber(row.n),
    };
  });
}

export function estimateClassroomBase(comp: CalcMuestraComponente) {
  const fromResult = safeNumber(comp.resultado?.aulas_base_total, 0);
  if (fromResult > 0) return fromResult;
  const fixed = (comp.marco.estratos ?? []).reduce((sum, e) => sum + safeNumber(e.aulas_base_fijas, 0), 0);
  if (fixed > 0) return fixed;
  const target = safeNumber(comp.meta.valor, 0);
  if (target <= 0) return null;
  const operative = target * (1 + safeNumber(comp.parametros.oversample_pct, 0));
  const effectiveClassroom = Math.max(1, safeNumber(comp.parametros.promedio_conglomerado, 25) * safeNumber(comp.parametros.tau, 0.7));
  return Math.ceil(operative / effectiveClassroom);
}

/**
 * Deriva los estratos facultad×sexo del marco recién construido (filas de
 * población del frame) para sincronizarlos con los componentes del cálculo.
 * Es el handoff Marco → Cálculo: sin esto el estudio se queda con N = 0
 * aunque la base ya esté leída y depurada.
 */
export function estratosDesdeFrame(
  populationRows: Array<Record<string, unknown>>,
): { estratos: CalcMuestraEstrato[]; total: number } | null {
  if (!populationRows.length) return null;
  const facultyKeys = ["faculty", "facultad", "unidad_academica", "escuela"];
  const sexKeys = ["sex", "sexo", "genero", "gender"];
  const leer = (row: Record<string, unknown>, keys: string[]) => {
    for (const key of keys) {
      const value = Array.isArray(row[key]) ? (row[key] as unknown[])[0] : row[key];
      if (value != null && String(value).trim()) return String(value).trim();
    }
    return "";
  };

  const porFacultad = new Map<string, Map<string, number>>();
  const porSexo = new Map<string, number>();
  let total = 0;
  for (const row of populationRows) {
    const facultad = leer(row, facultyKeys);
    if (!facultad) continue;
    const sexo = leer(row, sexKeys) || "Sin dato";
    total += 1;
    const sexos = porFacultad.get(facultad) ?? new Map<string, number>();
    sexos.set(sexo, (sexos.get(sexo) ?? 0) + 1);
    porFacultad.set(facultad, sexos);
    porSexo.set(sexo, (porSexo.get(sexo) ?? 0) + 1);
  }
  if (!porFacultad.size || total === 0) return null;

  // Las dos categorías de sexo dominantes definen sub_a/sub_b (orden estable).
  const sexosOrdenados = [...porSexo.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
  const subA = sexosOrdenados[0] ?? "Sin dato";
  const subB = sexosOrdenados[1] ?? "";

  const estratos = [...porFacultad.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "es"))
    .map(([label, sexos]) => {
      const nA = sexos.get(subA) ?? 0;
      const nB = subB ? sexos.get(subB) ?? 0 : 0;
      const n = [...sexos.values()].reduce((sum, v) => sum + v, 0);
      return {
        label,
        N: n,
        N_a: nA,
        N_b: nB,
        sub_a_label: subA,
        sub_b_label: subB || "Otro",
      } as CalcMuestraEstrato;
    });
  return { estratos, total };
}
