// dashboard.ts: lo que queda de Codificación en el antiguo cliente del Dashboard (el tablero anterior salió el
// 2026-12-09; el tablero usa dashboardTablero.ts). Extraído de client.ts (split por dominio, 2026-07). Los consumidores
// importan del barrel ./client; este módulo no cambia el contrato.

import { apiFetch, downloadFailedMessage, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";
import { normalizarCambiosDeCodigos, type CambiosDeCodigos } from "./codificacionCambios";
import type { CodifAplicarAvisos, CodifSinRecodificar } from "./codificacion";
import { normalizeCodifAplicarAvisos, normalizeCodifAvisoFuente, normalizeCodifMotivoOmision } from "./codificacion";

export type AplicarResult = {
  ok: true;
  data_adaptada: { file_id: string; size: number };
  instrumento_adaptado: { file_id: string; size: number };
};

export type CodifAplicarRespuesta = CodifAplicarAvisos & {
  ok: true;
  job_id: string;
  kind: string;
  sin_recodificar?: CodifSinRecodificar[];
  /** B1: Codificación leyó otro n que el de la base (`normalizeCodifAvisoFuente`); `null` sin aviso. */
  aviso_fuente?: string | null;
};

export async function apiCodifAplicar(): Promise<CodifAplicarRespuesta> {
  // `sin_recodificar` (ADR 0078, invariante 5): qué variables se entregan sin
  // recodificar, separando la decisión deliberada del olvido. Informa, no
  // bloquea — un gate acá se satisfaría desmarcando todo.
  // `omitidas` y `textos_sin_codigo` (ADR 0100, P1): lo que el catálogo no
  // alcanzó a aplicar. Llegan de R y se normalizan a la defensiva.
  const raw = await handle<{
    ok: true;
    job_id: string;
    kind: string;
    sin_recodificar?: CodifSinRecodificar[];
    omitidas?: unknown;
    textos_sin_codigo?: unknown;
    avisos_incompletos?: unknown;
    aviso_fuente?: unknown;
  }>(
    await apiFetch("/api/codificacion/aplicar", { method: "POST", headers: headers() })
  );
  const avisos = normalizeCodifAplicarAvisos(raw);
  return {
    ok: raw.ok,
    job_id: raw.job_id,
    kind: raw.kind,
    sin_recodificar: raw.sin_recodificar,
    omitidas: avisos.omitidas,
    textos_sin_codigo: avisos.textos_sin_codigo,
    avisos_incompletos: avisos.avisos_incompletos,
    aviso_fuente: normalizeCodifAvisoFuente(raw),
  };
}

// ---- Plan de adaptación (paso 3) ------------------------------------------

export type PlanCodigoItem = {
  codigo: string;
  etiqueta: string;
  n_respuestas: number;
};

export type PlanPregunta = {
  parent: string;
  parent_label: string;
  tipo: string;
  modo_so: string;
  text_col: string;
  nueva_variable: string;
  n_grupos: number;
  n_codigos_nuevos: number;
  n_codigos_reutilizados: number;
  n_respuestas_afectadas: number;
  codigos_nuevos: PlanCodigoItem[];
  codigos_reutilizados: PlanCodigoItem[];
  bridge_soportado: boolean;
  /** Con `bridge_soportado` falso: la causa en llano, la misma del aviso de `/aplicar` (ADR 0100, P1). */
  motivo_omision?: string;
  /** Con `bridge_soportado` falso: el código del motivo (`sin_texto_emparejado`, `sin_modo`…), para ofrecer la acción. */
  motivo_codigo?: string;
  /** El enlace con "Otros" se corrigió o pide revisión: se lee con `leerAvisoOtro`. */
  aviso_otro?: unknown;
};

export type PlanAdaptacion = {
  ok: true;
  preguntas: PlanPregunta[];
  totales: {
    n_preguntas: number;
    n_variables_nuevas: number;
    n_codigos_nuevos: number;
    n_codigos_reutilizados: number;
  };
  /** La base cambió después de la última adaptación: hay que volver a adaptar. */
  respuestas_cambiaron?: boolean;
  /** Preguntas cuyos códigos cambiaron después de aplicarlos. */
  cambios?: CambiosDeCodigos;
};

export async function apiCodifPlanAdaptacion(): Promise<PlanAdaptacion> {
  const plan = await handle<PlanAdaptacion & { cambios_de_codigos?: unknown }>(
    await apiFetch("/api/codificacion/plan-adaptacion", { headers: headers() })
  );
  const preguntas: PlanPregunta[] = Array.isArray(plan.preguntas) ? plan.preguntas : [];
  const cambiaron: unknown = plan.respuestas_cambiaron;
  return {
    ...plan,
    cambios: normalizarCambiosDeCodigos(plan.cambios_de_codigos),
    respuestas_cambiaron: (Array.isArray(cambiaron) ? cambiaron[0] : cambiaron) === true,
    preguntas: preguntas.map((p) => ({
      ...p,
      motivo_omision: normalizeCodifMotivoOmision(p.motivo_omision),
    })),
  };
}

// ---- Export / Import JSON de configuración --------------------------------
// Exporta configuración portable versionada. Importar siempre pasa por preview
// antes de aplicar cambios sobre el estado de codificación del .pulso.

export type CodifConfigStatus = "compatible" | "needs_confirmation" | "conflict" | "missing";
export type CodifConfigConfidence = "strong" | "medium" | "weak" | "none";
export type CodifConfigImportStrategy = "keep" | "merge_missing" | "replace" | "duplicate";

export type CodifConfigOption = {
  code: string;
  label: string;
};

export type CodifConfigCategory = {
  code: string;
  label: string;
  description?: string;
  origin?: string;
};

export type CodifConfigVariable = {
  id: string;
  role: string;
  base_id: string;
  base_label?: string;
  scope?: string;
  name: string;
  label: string;
  type: string;
  list_norm?: string;
  parent_col?: string;
  text_col?: string;
  mode_so?: string;
  fingerprint?: string;
  options_fingerprint?: string;
  options?: CodifConfigOption[];
  categories?: CodifConfigCategory[];
  rules?: unknown[];
  recodes?: unknown[];
  bins?: unknown[];
  configuration?: unknown;
};

export type CodifMatrixSummary = {
  source_sheet?: string;
  total?: {
    carrera?: string;
    filas?: number;
    puestos_categorizados?: number;
    puestos_revision?: number;
    funciones_categorizadas?: number;
    funciones_revision?: number;
    filas_revision?: number;
  } | null;
  by_career?: Array<{
    carrera?: string;
    filas?: number;
    puestos_categorizados?: number;
    puestos_revision?: number;
    funciones_categorizadas?: number;
    funciones_revision?: number;
    filas_revision?: number;
  }>;
};

export type CodifConfigBundle = {
  ok: true;
  schema_version: "prosecnur.coding_config.v1" | string;
  exported_at: string;
  app_version: string;
  project_label: string;
  mode: "unibase" | "multibase" | string;
  processing_mode?: string;
  suggested_filename?: string;
  variables: CodifConfigVariable[];
  metadata?: {
    source?: string;
    notes?: string;
    exported_bases?: string[];
    matrix_layouts?: string[];
    matrix_summary?: CodifMatrixSummary | null;
    normalization?: {
      adopted_text_duplicates?: Array<{
        base_id: string;
        parent: string;
        text_col: string;
        mode_so: string;
        child: string;
        parent_groups_before: number;
        child_groups: number;
        parent_groups_after: number;
        action: string;
      }>;
    };
    contains_case_rows?: boolean;
    contains_response_match_values?: boolean;
    warnings?: string[];
  };
};

export type CodifImportPreviewItem = {
  match_id: string;
  source: {
    id: string;
    base_id: string;
    name: string;
    label: string;
    type: string;
    mode_so?: string;
    text_col?: string;
  };
  target: {
    base_id: string;
    name: string;
    label: string;
    type: string;
    fingerprint?: string;
  };
  status: CodifConfigStatus;
  confidence: CodifConfigConfidence;
  existing_state: boolean;
  reason: string;
  changes: {
    categories_new: number;
    categories_overwrite: number;
    rules_add: number;
    recodes_add: number;
  };
  matrix_layout?: "case_code_matrix" | "paired_category_matrix" | string;
  matrix_diagnostics?: {
    rows?: number;
    unique_cases?: number;
    unique_texts?: number;
    duplicate_case_rows?: number;
    matched_cases?: number;
    unmatched_cases?: number;
    review_rows?: number;
    categorized?: number;
    blocking?: boolean;
    code_label_conflicts?: string[];
  };
  default_strategy: CodifConfigImportStrategy;
  can_apply: boolean;
};

export type CodifImportPreview = {
  ok: true;
  schema_version: string;
  file_name?: string;
  source: {
    project_label?: string;
    exported_at?: string;
    mode?: string;
    variables: number;
    variables_after_normalization?: number;
    variables_effective_after_normalization?: number;
    normalization?: {
      adopted_text_duplicates?: Array<{
        base_id: string;
        parent: string;
        text_col: string;
        mode_so: string;
        child: string;
        parent_groups_before: number;
        child_groups: number;
        parent_groups_after: number;
        action: string;
      }>;
    };
  };
  target: {
    project_label?: string;
    mode?: string;
    bases: string[];
  };
  items: CodifImportPreviewItem[];
  summary: {
    compatible: string[];
    needs_confirmation: string[];
    missing: string[];
    conflicts: string[];
    n_compatible: number;
    n_needs_confirmation: number;
    n_missing: number;
    n_conflicts: number;
  };
  matrix_summary?: CodifMatrixSummary | null;
  requires_confirmation: boolean;
};

export type CodifImportSelection = {
  match_id: string;
  strategy?: CodifConfigImportStrategy;
  note?: string;
};

export type CodifImportApplyResult = {
  ok: true;
  imported: CodifImportPreviewItem[];
  versioned: CodifImportPreviewItem[];
  skipped: string[];
  audit: {
    event: "coding_config_import";
    imported_at: string;
    file_name: string;
    schema_version: string;
    variables_imported: number;
    variables_versioned: number;
    variables_skipped: number;
    conflicts: number;
  };
  summary: {
    variables_imported: number;
    variables_versioned: number;
    variables_skipped: number;
    conflicts: number;
  };
};

export type CodifExcelCategorizationPreview = {
  ok: true;
  source_format: "categorization_excel" | "matrix_excel";
  bundle: CodifConfigBundle;
  preview: CodifImportPreview;
};

export type CodifMatrixMap = {
  ok: true;
  bases: Array<{
    base: string;
    variables: Array<{
      variable: string;
      variable_label?: string;
      variable_kind?: string;
      variable_kind_label?: string;
      n_categorias?: number;
      n_casos?: number;
      n_asignaciones?: number;
      n_observaciones?: number;
      categories: Array<{
        codigo: string;
        etiqueta: string;
        category_role?: "regular" | "otro" | "no_contesta" | string;
        category_role_label?: string;
        n_respuestas: number;
        n_casos: number;
        n_asignaciones?: number;
        n_observaciones?: number;
        cases?: Array<{
          id_caso: string;
          respuesta: string;
          codigo: string;
          etiqueta: string;
          obs?: string;
        }>;
      }>;
    }>;
  }>;
};

export type CodifMatrixExportResult = {
  ok: true;
  file_id: string;
  size: number;
  visibility: "work" | "internal" | "client" | string;
};

export async function apiCodifExportJson() {
  return handle<CodifConfigBundle>(
    await apiFetch("/api/codificacion/export-json", { headers: headers() })
  );
}

export async function apiCodifImportJsonPreview(bundle: unknown, fileName?: string) {
  return handle<CodifImportPreview>(
    await apiFetch("/api/codificacion/import-json/preview", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ bundle, file_name: fileName ?? "" }),
    })
  );
}

export async function apiCodifImportJsonApply(bundle: unknown, selections: CodifImportSelection[], fileName?: string) {
  return handle<CodifImportApplyResult>(
    await apiFetch("/api/codificacion/import-json/apply", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ bundle, selections, file_name: fileName ?? "" }),
    })
  );
}

export async function apiCodifImportExcelCategorizationPreview(fileId: string, fileName?: string) {
  return handle<CodifExcelCategorizationPreview>(
    await apiFetch("/api/codificacion/import-categorias-excel/preview", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ file_id: fileId, file_name: fileName ?? "" }),
    })
  );
}

export async function apiCodifMatricesPreview(fileId: string, fileName?: string) {
  return handle<CodifExcelCategorizationPreview>(
    await apiFetch("/api/codificacion/matrices/preview", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ file_id: fileId, file_name: fileName ?? "" }),
    })
  );
}

export async function apiCodifMatricesApply(bundle: unknown, selections: CodifImportSelection[], fileName?: string) {
  return handle<CodifImportApplyResult>(
    await apiFetch("/api/codificacion/matrices/apply", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ bundle, selections, file_name: fileName ?? "" }),
    })
  );
}

export async function apiCodifMatricesMap(base?: string) {
  const query = base ? `?base=${encodeURIComponent(base)}` : "";
  return handle<CodifMatrixMap>(
    await apiFetch(`/api/codificacion/matrices/mapa${query}`, { headers: headers() })
  );
}

export async function apiCodifMatricesCasePatch(payload: {
  base: string;
  variable: string;
  id_caso: string;
  from_codigo?: string;
  codigo: string;
  etiqueta: string;
}) {
  return handle<{ ok: true; map: CodifMatrixMap }>(
    await apiFetch("/api/codificacion/matrices/caso", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export async function apiCodifMatricesExport(
  visibility: "work" | "internal" | "client",
  variables?: string[],
  base?: string,
) {
  return handle<CodifMatrixExportResult>(
    await apiFetch("/api/codificacion/matrices/export", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ visibility, variables: variables ?? [], base: base ?? "" }),
    })
  );
}

export async function apiCodifImportJson(bundle: unknown) {
  return handle<CodifImportPreview>(
    await apiFetch("/api/codificacion/import-json", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify(bundle),
    })
  );
}
