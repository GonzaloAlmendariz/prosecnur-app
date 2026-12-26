// =============================================================================
// Tipos compartidos de Fase 2 — Validación v2
// =============================================================================
// Contratos estables entre backend (R) y frontend (React). El backend arma
// `ViewDescriptor` JSON que el frontend renderiza con react-plotly.js.
// `ReglaCustom` es el formato persistido de reglas definidas desde la UI
// (se compila a una fila del plan al ejecutar).

import type {
  ExplorerRepeatContext,
  ExplorerRepeatVariableCount,
  ExplorerRepeatVariableScope,
} from "../../lib/rosterExplorer";
import type { ValidacionTabId as ValidacionTabIdCatalogo } from "../../lib/navegacion/catalogos/procesamiento";
import type { CamposDeEntregable } from "../../api/jobs";

/**
 * Tipo de visualización que el frontend sabe renderizar. Se mapea a una
 * configuración plotly concreta dentro de `plotly.data/layout` que el
 * backend ya deja lista.
 */
export type ViewKind =
  | "bar_stack"
  | "bar_h"
  | "half_donut"
  | "heatmap_semaforo"
  | "radar"
  | "chip_bars"
  | "kpi_card"
  | "scatterpolar"
  | "histogram"
  | "boxplot"
  | "table";

/**
 * Acción que el usuario puede disparar desde un chart (click en barra,
 * botón al pie, etc.). Las acciones pueden saltar a otra pestaña y
 * prefillear el store de esa pestaña con `payload`.
 */
export type ViewAction = {
  id: string;
  label: string;
  payload?: Record<string, unknown>;
  /**
   * La pestaña que nombra el motor. Puede venir con una clave vieja
   * (`instrumento`): se resuelve con `resolverPestanaValidacion`, que la lee
   * como alias.
   */
  target_tab?: string;
};

/**
 * Metadata útil para el header del chart (N válidos, N total, tipo de
 * variable detectado, empty_hint, etc.) — lo usa el wrapper `PlotlyView`
 * sin tocar el contenido del gráfico.
 */
export type ViewMeta = {
  var?: string;
  var_x?: string;
  var_y?: string;
  tipo?: "so" | "sm" | "num" | "fecha" | "texto" | "mixto";
  n_total?: number;
  n_validos?: number;
  eyebrow?: string;
  note?: string;
  severidad?: "neutral" | "success" | "warn" | "danger";
  n_secciones?: number;
  n_tipos?: number;
  total_con_casos?: number;
  empty_hint?: string;
  [k: string]: unknown;
};

/**
 * Descriptor único que viaja por la red. El backend produce, el frontend
 * renderiza. `plotly.data/layout` ya viene con todo lo necesario para
 * `<Plot data={...} layout={...} />` de react-plotly.js.
 */
export type ViewDescriptor = {
  version: 1;
  kind: ViewKind;
  title: string;
  subtitle?: string;
  meta?: ViewMeta;
  plotly: {
    data: unknown[]; // plotly traces (sin tipo estricto — opaque al front)
    layout: Record<string, unknown>;
    config?: Record<string, unknown>;
  };
  actions?: ViewAction[];
};

// -----------------------------------------------------------------------------
// Reglas custom
// -----------------------------------------------------------------------------
export type ReglaCustomTipo =
  | "no_nulo"
  | "rango_num"
  | "rango_fecha"
  | "outliers_iqr"
  | "outliers_z"
  | "duplicados"
  | "coherencia_2v"
  | "fuera_catalogo"
  | "select_multiple_hierarchy"
  | "select_multiple_exclusive"
  | "select_multiple_cardinality"
  | "select_multiple_selection";

export type ReglaCustomSeveridad = "error" | "advertencia" | "info";
export type ReglaCustomHallazgoKind = "caso_validar" | "inconsistencia_usuario";
export type ReglaTreatmentActionType =
  | "ignore_rule"
  | "exclude_cases"
  | "replace_value"
  | "set_value"
  | "recode_map"
  | "complete_select_multiple_hierarchy"
  | "adjust_select_multiple"
  | "nullify_fields";
export type ReglaTreatmentScope = "all" | "selected" | "single";
export type ReglaGateCondition = {
  variable: string;
  op:
    | "=="
    | "!="
    | ">"
    | ">="
    | "<"
    | "<="
    | "in"
    | "not_in"
    | "contains"
    | "not_contains"
    | "contains_any"
    | "contains_all"
    | "contains_none"
    | "is_empty"
    | "not_empty";
  value: string | string[];
};

export type ReglaCustom = {
  id: string; // "RC_001"
  created_at: string; // ISO8601
  activa: boolean;
  nombre: string;
  tipo: ReglaCustomTipo;
  variables: string[]; // 1+ nombres de variables afectadas
  params: Record<string, unknown>;
  mensaje: string;
  severidad: ReglaCustomSeveridad;
  hallazgo_kind?: ReglaCustomHallazgoKind;
  planned_action_type?: ReglaTreatmentActionType;
  recommended_scope?: ReglaTreatmentScope;
  gate_expr?: string;
  gate_conditions?: ReglaGateCondition[];
  /**
   * De dónde salió el criterio. Un sembrador puede proponer varios de golpe;
   * sin esta marca quedarían mezclados con los que el analista escribió con
   * criterio propio y ya no se podrían revisar ni descartar en bloque.
   * Ausente equivale a "manual" — es lo que había antes de que existiera.
   */
  origen?: "manual" | "sembrado";
  semilla?: ReglaSemillaMeta;
};

/**
 * Por qué un sembrador propuso este criterio. Viaja con la propuesta y se
 * conserva al guardarla, para que dentro de tres meses se sepa de dónde salió.
 */
export type ReglaSemillaMeta = {
  origen: string; // "procedencia" | "dominio" | …
  porque: string; // explicación en prosa, lista para mostrar
  n_casos_afectados?: number;
  /** Casos que la regla marcaría sobre la base cargada; solo donde el motor lo mide exacto. */
  n_casos_hoy?: number;
  [k: string]: unknown; // cada sembrador agrega lo suyo
};

/** Criterio propuesto por un sembrador: aún no está guardado. */
export type ReglaSemilla = Omit<ReglaCustom, "id" | "created_at"> & {
  semilla: ReglaSemillaMeta;
};

// -----------------------------------------------------------------------------
// Limpieza y normalización (tab de cierre)
// -----------------------------------------------------------------------------
export type LimpiezaProgreso = {
  plan_construido: boolean;
  auditoria_corrida: boolean;
  n_reglas_custom: number;
};

export type LimpiezaDecisionActionType =
  | ReglaTreatmentActionType
  | "normalize_value"
  | "impute_value";

export type LimpiezaDecisionScope =
  | "rule"
  | "case_subset"
  | "variable"
  | "cell_subset";

export type LimpiezaDecision = {
  id: string;
  source_type: "instrument_rule" | "custom_rule";
  source_id: string;
  scope: LimpiezaDecisionScope;
  target_case_ids: string[];
  target_variable: string | null;
  action_type: LimpiezaDecisionActionType;
  action_params: Record<string, unknown>;
  rationale: string;
  status: "draft" | "ready";
  created_at: string;
  updated_at: string;
  // Corrección 15-M del motor (contrato M2, secciones 1 y 5). Los calcula el
  // servidor al responder y no se guardan: si el cliente los manda, se
  // ignoran. Se leen con `normalizarAplicabilidad` (api/validacionAuditoria.ts).
  /** `true` si llega a alguna fila de la tabla principal auditada; `false` si a ninguna; `null` sin auditoría. */
  aplicable?: boolean | null;
  /** Por qué no se aplica; `null` si se aplica. */
  motivo_no_aplicable?: string | null;
  /** Los casos que la regla marcaba cuando la decisión pasó a lista (solo registro). */
  target_case_ids_resueltos?: string[];
  casos_resueltos_en?: string | null;
  /** Método con que se identificaron sus casos. */
  identificacion_casos?: unknown;
};

// Taxonomía tipada del motor AST (v3).
// - `tipo_regla` — técnico, enum cerrado. Determina cómo se evalúa.
// - `categoria_ux` — etiqueta legible para agrupar visualmente al usuario.
// - `fuente` — si la regla vino del XLSForm o fue creada desde la UI.
// - `tipo_variable` — el tipo ODK de la variable afectada (select_one,
//   integer, date, etc.). Renombra el confuso `tipo_observacion` legacy.
export type LimpiezaTipoRegla =
  | "required"
  | "skip"
  | "constraint"
  | "range"
  | "catalog"
  | "outlier"
  | "duplicate"
  | "coherence"
  | "select_multiple_cardinality"
  | "pattern"
  | "calculate_check"
  | "repeat_length"
  | "odk_raw";

export type LimpiezaFuente = "instrumento" | "custom";

export type LimpiezaQueueItem = {
  // Identificación
  source_type: "instrument_rule" | "custom_rule";
  source_id: string;
  nombre_regla: string;
  seccion: string | null;
  // Taxonomía tipada (contrato v3 — preferido)
  tipo_regla: LimpiezaTipoRegla;
  categoria_ux: string;       // etiqueta legible ("Completitud", "Saltos…")
  fuente: LimpiezaFuente;
  tipo_variable: string | null;  // tipo ODK de la variable (select_one, etc.)
  hallazgo_kind?: "inconsistencia_xlsform" | "caso_validar" | "inconsistencia_usuario";
  origen_detalle?: string;
  // --- Campos legacy (compatibilidad) — preferir los tipados de arriba ---
  /** @deprecated usar `fuente` */
  origen: string;
  /** @deprecated usar `categoria_ux` */
  categoria: string | null;
  /** @deprecated usar `tipo_variable` */
  tipo_observacion: string | null;
  // --- Estado y conteo ---
  /**
   * Una sola por regla, la que la regla declara (M4); `null` si la regla no
   * está ni en el plan ni en la auditoría. Antes de M4 salía por porcentaje.
   */
  severidad: string | null;
  variables: string[];
  n_casos: number;
  n_casos_cubiertos?: number;
  n_casos_pendientes?: number;
  porcentaje: number | null;
  decision_count: number;
  current_action: string | null;
  pending: boolean;
  impact_expected: string;
  /** Las otras reglas que marcan exactamente los mismos valores: un solo hallazgo y una sola decisión. */
  reglas_coincidentes?: { source_id: string; nombre_regla: string }[];
  planned_action_type?: ReglaTreatmentActionType | null;
  recommended_scope?: ReglaTreatmentScope | null;
  planned_action_params?: Record<string, unknown> | null;
};

export type LimpiezaDecisionSummary = {
  total_reglas_con_casos: number;
  total_reglas_automaticas: number;
  total_reglas_custom: number;
  /** A pesar del nombre son hallazgos, no casos (Corrección 15-M): no se muestra como casos. */
  total_casos_afectados: number;
  /** Hallazgos, pares (fila, regla): el mismo número que `cifras_hallazgos.n_hallazgos`. */
  total_hallazgos?: number;
  total_decisiones: number;
  decisiones_listas: number;
  pendientes: number;
  total_casos_excluidos: number;
  total_celdas_corregidas: number;
  total_reemplazos: number;
  total_imputaciones: number;
  total_transformaciones?: number;
  ready_to_finalize: boolean;
};

export type LimpiezaBeforeAfterPreview = {
  // Corrección 15-M (E8): antes y después se cuentan sobre la misma base, la que
  // se limpia. `filas_evaluadas` es el universo (la tabla principal auditada) y
  // `filas_fuera_universo` lo que el caso válido deja fuera; las dos pueden
  // llegar `null` con una auditoría anterior. Se leen con `normalizarVistaPrevia`.
  before: {
    total_inconsistencias: number;
    reglas_con_casos: number;
    reglas_total: number;
    filas_base: number;
    filas_evaluadas?: number | null;
    filas_fuera_universo?: number | null;
  };
  after: {
    total_inconsistencias: number;
    reglas_con_casos: number;
    reglas_total: number;
    filas_base: number;
    filas_evaluadas?: number | null;
    filas_fuera_universo?: number | null;
  };
  impact: {
    cases_excluded: number;
    cells_changed: number;
    replacements: number;
    normalizations: number;
    imputations: number;
    transformations?: number;
    rules_resolved: number;
  };
  residual_final: Array<Record<string, unknown>>;
  decisions_ready: number;
  /** Avisos de la aplicación: una decisión que no se aplica, y por qué. */
  warnings?: string[];
};

export type LimpiezaModuleStats = {
  limpieza: { decisiones: number; casos_excluidos: number };
  reemplazo: { decisiones: number; celdas: number };
  imputacion: { decisiones: number; celdas: number };
  transformacion?: { decisiones: number; celdas: number };
  decision_maker: { pendientes: number; listas: number };
};

/** Un archivo del cierre de Limpieza, con el nombre público y los campos del registro único (ADR 0133). */
export type LimpiezaArtifact = CamposDeEntregable & {
  kind: string;
  label: string;
  file_id: string;
  filename?: string;
  original_name: string;
  ext?: string;
  generated_at: string;
};

// ADR 0076 — linaje de la base depurada. `enabled` dice si la promoción rige
// ahora mismo; `bloqueo` sólo llega cuando no se pudo promover (hoy, bases con
// grupos repetibles) y `reverted_at` cuando el analista volvió atrás.
export type LimpiezaPromocion = {
  enabled: boolean;
  source_data_file_id: string;
  effective_data_file_id: string;
  applied_at?: string;
  n_casos_antes?: number | null;
  n_casos_despues?: number | null;
  bloqueo?: string;
  reverted_at?: string;
  // El backend sólo la manda en TRUE: la promoción rige pero el workspace de
  // validación que la justifica se vació (recargar el instrumento lo borra).
  sin_respaldo?: boolean;
  /** La base vigente ya está codificada sobre la limpia: reabrir o volver a cerrar retira esa codificación. */
  codificada?: boolean;
};

// `recommended_file_id` se retiró el 2026-08-15 (ADR 0076, Cumplimiento): era
// una recomendación sin consumidor, y desde que la base se promueve sola
// describía algo que ya no ocurre. `promocion` dice qué base rige.
/** ADR 0157 (D4): una tabla de un grupo que se repite podada al cerrar su encuesta. */
export type CascadaDeTabla = {
  tabla: string;
  nombre: string;
  n_antes: number | null;
  n_despues: number | null;
  n_quitados: number | null;
  /** Registros cuya llave no está en la encuesta: se conservan y no se descuentan. */
  n_sin_encuesta: number;
};

export type LimpiezaArtifactsBundle = {
  finalized_at?: string;
  promocion?: LimpiezaPromocion;
  cascada?: CascadaDeTabla[];
  files: LimpiezaArtifact[];
};

export type DecisionesPreservadas = {
  n: number;
  n_casos: number;
  n_sin_evaluar: number;
  n_sin_regla: number;
  n_sin_variable: number;
  n_sin_instrumento: number;
};

export type LimpiezaSummary = {
  ok: true;
  base_nombre: string | null;
  progreso: LimpiezaProgreso;
  // Decisiones que sobrevivieron a una recarga de instrumento y esperan en
  // cuarentena: no se aplican ni salen en la cola hasta que su regla reaparece
  // y su variable sigue en el formulario. `n_sin_evaluar` son las que todavía
  // no se comprobaron porque falta correr la auditoría.
  decisiones_preservadas?: DecisionesPreservadas;
  summary: LimpiezaDecisionSummary;
  kpis: ViewDescriptor[];
  top_reglas: ViewDescriptor | null;
  top_variables: ViewDescriptor | null;
  decision_queue: LimpiezaQueueItem[];
  decision_draft: LimpiezaDecision[];
  /**
   * Cifras de la última auditoría con su grano (Corrección 15-M); `null` sin
   * auditoría. Crudo del motor: se lee con `normalizarCifrasHallazgos`.
   */
  cifras_hallazgos?: unknown;
  /** Cómo se identifican los casos de la base auditada; `null` sin auditoría. Se lee con `normalizarIdentificacionCasos`. */
  identificacion_casos?: unknown;
  module_stats: LimpiezaModuleStats;
  before_after_preview: LimpiezaBeforeAfterPreview | null;
  artifacts: LimpiezaArtifactsBundle | Record<string, never>;
  actions: ViewAction[];
  /**
   * El cierre de la base (motor M5): cadena de casos, decisiones aplicadas y
   * archivos con su estado. Crudo del motor: se lee con `normalizarCierre`
   * (`api/validacionCierre.ts`).
   */
  cierre?: unknown;
};

// -----------------------------------------------------------------------------
// Identificadores de pestañas (deep-links)
// -----------------------------------------------------------------------------
export type ValidacionTabId = ValidacionTabIdCatalogo;

export type InstrumentoEstado = {
  ok: true;
  base_nombre: string | null;
  plan_construido: boolean;
  auditoria_corrida: boolean;
  n_reglas: number;
  variables_excluidas?: string[];
  n_variables_excluidas?: number;
  operational_config?: InstrumentoOperationalConfig;
  upstream_universe?: InstrumentoUpstreamUniverseSummary;
  views: ViewDescriptor[];
};

export type InstrumentoOperationalConfig = {
  version: 2;
  field_period: {
    enabled: boolean;
    variable: string;
    start_date: string;
    end_date: string;
    timezone: string;
  };
  duplicates: {
    enabled: boolean;
    variables: string[];
    matching_method: "response_similarity";
    similarity_threshold: number;
    minimum_coverage: number;
  };
  /**
   * Quién es el sujeto de un caso y quién lo recolectó. Se declara una vez por
   * estudio para que ninguna verificación tenga que nombrar variables de un
   * proyecto: el motor pregunta por el rol, no por la columna.
   */
  identity: {
    enabled: boolean;
    variables: string[];
    agent_variable: string;
    /** Número de encuesta o de ficha: solo para leer el caso en Hallazgos, no es la llave. */
    survey_number_variable: string;
    /** Quién digitó la ficha. */
    typist_variable: string;
  };
  /**
   * Qué hace que un caso cuente. En la práctica todo estudio ya lo tiene, pero
   * escrito dentro del `relevant` de cada pregunta — así la app lo hereda y
   * nunca lo sabe. Declararlo hace que el N sea defendible en vez de heredado.
   */
  caso_valido: {
    enabled: boolean;
    condiciones: Array<{
      variable: string;
      operador: "==" | "!=" | "in" | "not_in";
      valores: string[];
    }>;
  };
  /**
   * Qué preguntas abiertas se vigilan además del «otro, especifique», que el
   * instrumento ya delata solo. Las independientes se declaran porque no se
   * pueden inferir: un detector de «esto no dice nada» aplicado a todo campo de
   * texto marcó 103 de 104 teléfonos, que no tienen letras.
   */
  abiertas: {
    enabled: boolean;
    variables: string[];
  };
};

/** Candidatas que la app propone para declarar cada rol. Read-only. */
export type RolesSugerencias = {
  identidad: {
    /** `etiqueta`: el enunciado en el formulario; "" si no lo tiene. */
    llaves: Array<{ variable: string; etiqueta?: string; distintos: number; porque: string }>;
    agentes: Array<{ variable: string; etiqueta?: string; distintos: number; porque: string }>;
    /** Columnas que se leen como fecha (misma lectura que "Fecha fuera del operativo"). */
    fechas?: Array<{ variable: string; distintos: number; porque: string }>;
  };
  periodo: {
    columna: string;
    inicio: string;
    fin: string;
    n_casos_afectados: number;
    porque: string;
  } | null;
  caso_valido: Array<{
    variable: string;
    operador: "==" | "!=" | "in" | "not_in";
    valores: string[];
    n_reglas_gobernadas: number;
    n_casos_excluiria: number;
    /** Una variable de ruta también gobierna casi todas las reglas y no es un
     *  criterio de validez: adoptarla sacaría del universo a media muestra. */
    probable_rama: boolean;
    porque: string;
  }>;
  /** Preguntas de texto independientes: cuáles parecen contenido y cuáles
   *  captura operativa (un código, un teléfono). Declarar una operativa
   *  alertaría en cada caso de la base, así que la evidencia va visible. */
  abiertas?: Array<{
    variable: string;
    etiqueta: string;
    n_respuestas: number;
    palabras_promedio: number;
    probable_operativa: boolean;
    porque: string;
    ejemplos: string[];
  }>;
};

export type InstrumentoUpstreamUniverseSummary = {
  applied: boolean;
  variable: string;
  total: number;
  included: number;
  excluded_test: number;
  excluded_unclassified: number;
  inherited_from?: string | null;
  applied_at?: string | null;
};

export type InstrumentoVariableExclusionOption = {
  variable: string;
  label: string;
  n_reglas: number;
  n_reglas_con_casos: number;
  n_inconsistencias: number;
};

export type InstrumentoVariablesExcluidas = {
  ok: true;
  base_nombre: string | null;
  variables: string[];
  opciones: InstrumentoVariableExclusionOption[];
  /** Por qué se excluyó cada variable; ausente en proyectos anteriores. */
  motivos?: Record<string, { motivo: string; decidido_en: string }>;
};

export type ExploradorVariable = {
  name: string;
  label: string;
  /** ADR 0157: pregunta de un grupo que se repite, listada desde su encuesta; se lee en esta tabla. */
  tabla?: string;
  tipo: "so" | "sm" | "num" | "fecha" | "texto" | "mixto";
  n_validos: number;
  n_nulos: number;
  /** Instancias donde la variable es estructuralmente aplicable. */
  n_aplicables?: number;
  /** Papel de la variable dentro de una base hija repetible. */
  repeat_scope?: ExplorerRepeatVariableScope | null;
  /** Códigos de instancia para los que el relevant del instrumento aplica. */
  applicable_codes?: string[];
  /** Fuente usada para resolver la aplicabilidad (AST, instrumento o fallback). */
  applicability_source?: string | null;
  /** Conteos ya segmentados por la identidad de la instancia. */
  counts_by_code?: ExplorerRepeatVariableCount[];
};

export type ExploradorSeccion = {
  nombre: string;
  variables: ExploradorVariable[];
};

export type ExploradorVariablesList = {
  ok: true;
  base_nombre: string | null;
  secciones: ExploradorSeccion[];
  n_variables: number;
  /** Dimensión estructural que gobierna la repetición, ausente en bases normales. */
  repeat_context?: ExplorerRepeatContext | null;
};

export type ReglasCustomList = {
  ok: true;
  base_nombre: string | null;
  reglas: ReglaCustom[];
};
