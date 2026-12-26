// xlsformEditor.ts — colección multi-formulario del editor XLSForm + carga.
// Extraído de client.ts (split por dominio, 2026-07). Los consumidores
// importan del barrel ./client; este módulo no cambia el contrato.

import type { EfectoDelUniverso, TrabajoConservado } from "./cargaTrabajo";
import { ApiError, apiFetch, handle, headers } from "./core";
import { normalizarCambiosDeRespuestas, type EstudioBase, type EstudioLogicSyncResult, type EstudioPayload } from "./estudio";
import { type AsyncJobStart, type CamposDeEntregable, camposDeEntregable, jobResultDomainError, type JobStart } from "./jobs";
import { normalizeShareArray } from "./graficos";
import { normalizeCargaReviewOpcionesSinLeer, type CargaReviewOpcionesSinLeer } from "./cargaReviewOpcionesSinLeer";
export type { CargaReviewOpcionSinLeer, CargaReviewOpcionesSinLeer } from "./cargaReviewOpcionesSinLeer";
import { normalizeCargaReviewCodigosFuera, type CargaReviewCodigosFuera } from "./cargaReviewCodigosFuera";
export type { CargaReviewCodigoFuera, CargaReviewCodigosFuera } from "./cargaReviewCodigosFuera";
import { normalizeDatoPersonal, type DatoPersonal } from "./reconciliacionDatoPersonal";
import { normalizeCargaReviewPropias, type CargaReviewPropias } from "./cargaReviewPropias";
export type { CargaReviewPropia, CargaReviewPropias } from "./cargaReviewPropias";
export type { DatoPersonal } from "./reconciliacionDatoPersonal";
import { type DeclaracionLogicaExterna, normalizeLogicaExternaSource } from "./xlsformLogicaExterna";
import type { MonitoreoKoboAssetItem, MonitoreoProcessingHandoffPromoteResult } from "./monitoreo";
import { type EditorPayloadWithHallazgos, type Hallazgo, normalizeEditorPayload, normalizePersistedXlsformWorkbook, type SurveyMonkeyLogicState, type SurveyMonkeyVisualLogicAction, type SurveyMonkeyVisualLogicRule, type XlsformEditorPayload, type XlsformEditorWorkbook, type XlsformFormSource, type XlsformFueraDelFormularioItem, type XlsformSourceRecord, type XlsformSourceValue } from "./multiIntegrado";

// -----------------------------------------------------------------------------
// Colección multi-formulario del editor XLSForm (Oleada 2)
// -----------------------------------------------------------------------------
// Un proyecto puede alojar varios formularios. El backend mantiene una
// colección nombrada por `id` más un espejo del activo (`s$xlsform_state`,
// shape retrocompatible que consumen Carga/Monitoreo/etc.). El frontend es
// autoritativo del `id` (lo genera con crypto.randomUUID()).

/** Entrada ligera del índice de la biblioteca (sin workbook). */
export type XlsformPublicationStatus =
  | "draft"
  | "published"
  | "changes_pending"
  | "blocked";

export type XlsformPublicationDiagnostic = {
  id: string;
  title: string;
  detail: string;
  rowIndex?: number;
};

export type XlsformInstrumentRevision = {
  schema: string;
  revision_id: string;
  form_id: string;
  revision_no: number;
  content_sha256: string;
  xlsform_file_id: string;
  published_at: string;
};

/** Base del estudio que está usando una revisión de este formulario. */
export type XlsformPublicationBoundBase = {
  base: string;
  revision_id: string;
  revision_no: number;
  /** Usa la última revisión publicada, no una anterior. */
  is_latest: boolean;
};

export type XlsformFormPublication = {
  status: XlsformPublicationStatus;
  draft_content_sha256: string;
  latest_revision: XlsformInstrumentRevision | null;
  blockers: XlsformPublicationDiagnostic[];
  warnings: XlsformPublicationDiagnostic[];
  /**
   * Consecuencia observable de publicar. Vacío significa que ninguna base del
   * estudio está usando todavía este instrumento — publicar sin esto era un
   * acto sin efecto visible para el usuario.
   */
  bound_bases: XlsformPublicationBoundBase[];
  /** Hay respuestas de este formulario, o pudo haberlas en la plataforma: sus códigos ya no se cambian sin costo. */
  con_respuestas?: boolean;
  /** Versión guardada al actualizar el cuestionario con otro archivo. */
  version_anterior?: { archivo: string; guardada_en: string } | null;
  can_publish: boolean;
  can_delete: boolean;
};

export type FormLibraryEntry = {
  id: string;
  name: string;
  source: XlsformFormSource | null;
  saved_at: number;
  active: boolean;
  /** Conteos calculados en el backend sobre el workbook (para tarjetas del hub
   * sin traer el workbook completo). Ausentes en índices locales antiguos. */
  n_questions?: number;
  n_sections?: number;
  publication: XlsformFormPublication;
};

/** Formulario completo persistido (con workbook + hallazgos). */
export type PersistedXlsformForm = {
  id: string;
  name?: string;
  workbook: XlsformEditorWorkbook;
  source: XlsformFormSource | null;
  hallazgos: Hallazgo[];
  saved_at: number;
};

const XLSFORM_SOURCE_FIELDS = [
  "schema",
  "kind",
  "original_name",
  "actor_key",
  "survey_id",
  "survey_title",
  "translated_at",
  "definition_sha256",
  "definition_fetched_at",
  "question_count",
  "logic_status",
  "publication_guard",
  "variants",
  "remote_payload_sha256_observed",
  "definition_hash_scope",
  "translation_profile",
  "provenance",
  "logic_confirmed_at",
  "logic_confirmation_method",
  "logic_review",
  "logic_external",
  "fuera_del_formulario",
] as const;

const SENSITIVE_SOURCE_KEY = /(?:^|[_-])(?:token|authorization|password|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|cookie|credential|session)(?:$|[_-])/i;

function sanitizeXlsformSourceValue(value: unknown, depth = 0): XlsformSourceValue | undefined {
  if (depth > 12) return undefined;
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeXlsformSourceValue(item, depth + 1))
      .filter((item): item is XlsformSourceValue => item !== undefined);
  }
  if (typeof value !== "object") return undefined;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !SENSITIVE_SOURCE_KEY.test(key))
    .flatMap(([key, item]) => {
      const sanitized = sanitizeXlsformSourceValue(item, depth + 1);
      return sanitized === undefined ? [] : [[key, sanitized] as const];
    });
  return Object.fromEntries(entries) as XlsformSourceRecord;
}

/**
 * Lista `{tipo, nombre, detalle}` de lo que no entra al formulario (H9). El
 * backend serializa una lista de un elemento como objeto suelto (auto_unbox),
 * así que también se acepta ese caso. `undefined` si no viene o queda vacía.
 */
export function normalizeFueraDelFormulario(value: unknown): XlsformFueraDelFormularioItem[] | undefined {
  if (value == null) return undefined;
  const items = Array.isArray(value) ? value : [value];
  const out = items.flatMap((item): XlsformFueraDelFormularioItem[] => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const raw = item as Record<string, unknown>;
    const texto = (v: unknown) => (typeof v === "string" ? v.trim() : Array.isArray(v) && typeof v[0] === "string" ? v[0].trim() : "");
    const detalle = texto(raw.detalle);
    if (!detalle) return [];
    return [{ tipo: texto(raw.tipo) || "otro", nombre: texto(raw.nombre), detalle }];
  });
  return out.length ? out : undefined;
}

/** Normaliza y sanea la procedencia usando exclusivamente su allowlist pública. */
export function normalizeXlsformFormSource(value: unknown): XlsformFormSource | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const allowed = Object.fromEntries(
    XLSFORM_SOURCE_FIELDS
      .filter((key) => Object.prototype.hasOwnProperty.call(raw, key))
      .map((key) => [key, raw[key]]),
  );
  const sanitized = sanitizeXlsformSourceValue(allowed);
  if (!sanitized || Array.isArray(sanitized) || typeof sanitized !== "object") return null;
  const safe = sanitized as XlsformSourceRecord;
  const kind = typeof safe.kind === "string" && safe.kind.trim() ? safe.kind : null;
  const originalName = typeof safe.original_name === "string" && safe.original_name.trim()
    ? safe.original_name
    : null;
  const variants = Array.isArray(safe.variants)
    ? safe.variants.filter((item): item is XlsformSourceRecord => (
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
      ))
    : undefined;
  const provenance = safe.provenance && typeof safe.provenance === "object" && !Array.isArray(safe.provenance)
    ? safe.provenance as XlsformSourceRecord
    : undefined;
  const logicReview = safe.logic_review && typeof safe.logic_review === "object" && !Array.isArray(safe.logic_review)
    ? safe.logic_review as XlsformSourceRecord
    : undefined;
  const fueraDelFormulario = normalizeFueraDelFormulario(safe.fuera_del_formulario);
  const logicExternal = normalizeLogicaExternaSource(safe.logic_external);
  const questionCount = typeof safe.question_count === "number" && Number.isFinite(safe.question_count)
    ? safe.question_count
    : null;
  const normalized: XlsformFormSource = {
    kind,
    original_name: originalName,
  };
  for (const field of XLSFORM_SOURCE_FIELDS) {
    if (field === "kind" || field === "original_name" || field === "variants"
      || field === "provenance" || field === "logic_review" || field === "question_count"
      || field === "fuera_del_formulario" || field === "logic_external") continue;
    const item = safe[field];
    if (typeof item === "string" || item === null) {
      normalized[field] = item;
    }
  }
  if (Object.prototype.hasOwnProperty.call(safe, "question_count")) normalized.question_count = questionCount;
  if (variants) normalized.variants = variants;
  if (provenance) normalized.provenance = provenance;
  if (logicReview) normalized.logic_review = logicReview;
  if (logicExternal) normalized.logic_external = logicExternal;
  if (fueraDelFormulario) normalized.fuera_del_formulario = fueraDelFormulario;
  const hasRichMetadata = Object.keys(normalized).some((key) => key !== "kind" && key !== "original_name");
  return kind == null && originalName == null && !hasRichMetadata ? null : normalized;
}

function normalizePublicationDiagnostic(value: unknown): XlsformPublicationDiagnostic | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const id = typeof v.id === "string" && v.id.trim() ? v.id : "publication_diagnostic";
  const title = typeof v.title === "string" && v.title.trim() ? v.title : "Revisar formulario";
  const detail = typeof v.detail === "string" ? v.detail : "";
  const rawRowIndex = v.rowIndex ?? v.row_index;
  const rowIndex = typeof rawRowIndex === "number" && Number.isFinite(rawRowIndex)
    ? rawRowIndex
    : undefined;
  return { id, title, detail, ...(rowIndex == null ? {} : { rowIndex }) };
}

function normalizeInstrumentRevision(value: unknown): XlsformInstrumentRevision | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const revisionId = typeof v.revision_id === "string" ? v.revision_id : "";
  const formId = typeof v.form_id === "string" ? v.form_id : "";
  const contentSha256 = typeof v.content_sha256 === "string" ? v.content_sha256 : "";
  const xlsformFileId = typeof v.xlsform_file_id === "string" ? v.xlsform_file_id : "";
  const revisionNo = Number(v.revision_no);
  if (!revisionId || !formId || !contentSha256 || !xlsformFileId || !Number.isFinite(revisionNo)) {
    return null;
  }
  return {
    schema: typeof v.schema === "string" && v.schema ? v.schema : "instrument_revision/v1",
    revision_id: revisionId,
    form_id: formId,
    revision_no: revisionNo,
    content_sha256: contentSha256,
    xlsform_file_id: xlsformFileId,
    published_at: typeof v.published_at === "string" ? v.published_at : "",
  };
}

function normalizePublicationBoundBase(value: unknown): XlsformPublicationBoundBase | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const base = typeof v.base === "string" ? v.base.trim() : "";
  if (!base) return null;
  const revisionNo = Number(v.revision_no);
  return {
    base,
    revision_id: typeof v.revision_id === "string" ? v.revision_id : "",
    revision_no: Number.isFinite(revisionNo) ? revisionNo : 0,
    is_latest: v.is_latest === true,
  };
}

export function normalizeXlsformFormPublication(value: unknown): XlsformFormPublication {
  const v = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const latestRevision = normalizeInstrumentRevision(v.latest_revision);
  const blockers = Array.isArray(v.blockers)
    ? v.blockers
      .map(normalizePublicationDiagnostic)
      .filter((item): item is XlsformPublicationDiagnostic => item != null)
    : [];
  const warnings = Array.isArray(v.warnings)
    ? v.warnings
      .map(normalizePublicationDiagnostic)
      .filter((item): item is XlsformPublicationDiagnostic => item != null)
    : [];
  const draftContentSha256 = typeof v.draft_content_sha256 === "string"
    ? v.draft_content_sha256
    : "";
  const declaredStatus = v.status;
  const inferredStatus: XlsformPublicationStatus = blockers.length > 0
    ? "blocked"
    : latestRevision == null
      ? "draft"
      : draftContentSha256 === latestRevision.content_sha256
        ? "published"
        : "changes_pending";
  const status: XlsformPublicationStatus =
    declaredStatus === "draft"
      || declaredStatus === "published"
      || declaredStatus === "changes_pending"
      || declaredStatus === "blocked"
      ? declaredStatus
      : inferredStatus;
  const canPublishDefault = status !== "published" && status !== "blocked" && Boolean(draftContentSha256);
  const boundBases = Array.isArray(v.bound_bases)
    ? v.bound_bases
      .map(normalizePublicationBoundBase)
      .filter((item): item is XlsformPublicationBoundBase => item != null)
    : [];
  return {
    status,
    draft_content_sha256: draftContentSha256,
    latest_revision: latestRevision,
    blockers,
    warnings,
    bound_bases: boundBases,
    con_respuestas: v.con_respuestas !== false,
    version_anterior: versionAnterior(v.version_anterior),
    can_publish: typeof v.can_publish === "boolean" ? v.can_publish : canPublishDefault,
    can_delete: typeof v.can_delete === "boolean" ? v.can_delete : latestRevision == null,
  };
}

function versionAnterior(value: unknown): { archivo: string; guardada_en: string } | null {
  const v = (value ?? null) as Record<string, unknown> | null;
  return typeof v?.guardada_en === "string" && v.guardada_en ? { archivo: typeof v.archivo === "string" ? v.archivo : "", guardada_en: v.guardada_en } : null;
}

export async function apiGuardarVersionAnterior(id: string, workbook: XlsformEditorWorkbook, archivo: string): Promise<void> {
  await handle(await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}/version-anterior`, {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ workbook, archivo }),
  }));
}

export async function apiVersionAnterior(id: string): Promise<{ workbook: XlsformEditorWorkbook; archivo: string }> {
  const r = await handle<{ workbook?: unknown; archivo?: unknown }>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}/version-anterior`, { method: "GET", headers: headers() }),
  );
  const workbook = normalizePersistedXlsformWorkbook(r.workbook);
  if (!workbook) throw new Error("La versión anterior no se pudo leer.");
  return { workbook, archivo: typeof r.archivo === "string" ? r.archivo : "" };
}

/** `saved_at` del backend a milisegundos. Llega como número (lo que sella el
 *  autosave del editor) o como ISO `"2026-11-07T15:04:05Z"` (lo que pone el
 *  servidor cuando el cliente no lo manda: API, otra sesión, guardado de
 *  revisión). Leer el ISO como 0 hacía que un formulario actualizado fuera del
 *  navegador pareciera más viejo que la copia de localStorage. */
export function savedAtMs(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string" || !value.trim()) return 0;
  const asNumber = Number(value);
  if (Number.isFinite(asNumber)) return asNumber;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeFormLibraryEntry(value: unknown): FormLibraryEntry | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const id = typeof v.id === "string" ? v.id : "";
  if (!id) return null;
  const savedAt = savedAtMs(v.saved_at);
  return {
    id,
    name: typeof v.name === "string" && v.name.trim() ? v.name : "Formulario",
    source: normalizeXlsformFormSource(v.source),
    saved_at: savedAt,
    active: v.active === true,
    n_questions: typeof v.n_questions === "number" ? v.n_questions : undefined,
    n_sections: typeof v.n_sections === "number" ? v.n_sections : undefined,
    publication: normalizeXlsformFormPublication(v.publication),
  };
}

/**
 * El instrumento vinculado al estudio (el XLSForm de su base), que el editor puede abrir como un
 * formulario más (auditoría visual del 4 nov 2026, hallazgo 12).
 */
/** `form_id`: el formulario de la biblioteca del que sale, cuando la base está ligada a una de sus revisiones. */
export type InstrumentoDelEstudio = { file_id: string; nombre: string; base: string; n_questions: number; form_id?: string | null };

export function normalizarInstrumentoDelEstudio(value: unknown): InstrumentoDelEstudio | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const r = value as Record<string, unknown>;
  const fileId = typeof r.file_id === "string" ? r.file_id : "";
  if (!fileId) return null;
  const n = Number(r.n_questions);
  return {
    file_id: fileId,
    nombre: typeof r.nombre === "string" ? r.nombre : "",
    base: typeof r.base === "string" ? r.base : "",
    n_questions: Number.isFinite(n) && n > 0 ? Math.round(n) : 0,
    form_id: typeof r.form_id === "string" && r.form_id ? r.form_id : null,
  };
}

/** La llave del caso que declaró Material de campo (estudio_llave_del_caso.R): columna de la base y pregunta sugerida. */
export type LlaveDelCaso = { nombre: string; campo: string };

export function normalizarLlaveDelCaso(value: unknown): LlaveDelCaso | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const r = value as Record<string, unknown>;
  const nombre = typeof r.nombre === "string" ? r.nombre.trim() : "";
  if (!nombre) return null;
  return { nombre, campo: typeof r.campo === "string" ? r.campo : "" };
}

/** Abre el instrumento del estudio con la misma forma que `/import`. */
export async function apiXlsformEditorImportInstrumentoEstudio(): Promise<XlsformEditorPayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/import-instrumento-estudio", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  );
  return normalizeEditorPayload(raw);
}

export async function apiXlsformFormsList(): Promise<{
  ok: true;
  forms: FormLibraryEntry[];
  active_form_id: string | null;
  instrumento_del_estudio: InstrumentoDelEstudio | null;
  llave_del_caso: LlaveDelCaso | null;
}> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/forms", { method: "GET", headers: headers() }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  const forms = Array.isArray(r.forms)
    ? r.forms.map(normalizeFormLibraryEntry).filter((entry): entry is FormLibraryEntry => entry != null)
    : [];
  return {
    ok: true,
    forms,
    active_form_id: typeof r.active_form_id === "string" ? r.active_form_id : null,
    instrumento_del_estudio: normalizarInstrumentoDelEstudio(r.instrumento_del_estudio),
    llave_del_caso: normalizarLlaveDelCaso(r.llave_del_caso),
  };
}

export async function apiXlsformFormGet(id: string): Promise<{
  ok: true;
  form: PersistedXlsformForm | null;
}> {
  const raw = await handle<unknown>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: headers(),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  const formRaw = (r.form ?? {}) as Record<string, unknown>;
  const workbook = normalizePersistedXlsformWorkbook(formRaw.workbook);
  if (!workbook) return { ok: true, form: null };
  const savedAt = savedAtMs(formRaw.saved_at);
  return {
    ok: true,
    form: {
      id: typeof formRaw.id === "string" ? formRaw.id : id,
      name: typeof formRaw.name === "string" ? formRaw.name : undefined,
      workbook,
      source: normalizeXlsformFormSource(formRaw.source),
      hallazgos: Array.isArray(formRaw.hallazgos) ? (formRaw.hallazgos as Hallazgo[]) : [],
      saved_at: savedAt,
    },
  };
}

export async function apiXlsformFormSave(form: PersistedXlsformForm): Promise<{
  ok: true;
  id: string;
  saved_at: number;
  active_form_id: string | null;
}> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/forms", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...form, source: normalizeXlsformFormSource(form.source) }),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  const savedAt = typeof r.saved_at === "number" && Number.isFinite(r.saved_at)
    ? r.saved_at
    : Number(r.saved_at) || Date.now();
  return {
    ok: true,
    id: typeof r.id === "string" ? r.id : form.id,
    saved_at: savedAt,
    active_form_id: typeof r.active_form_id === "string" ? r.active_form_id : null,
  };
}

export async function apiXlsformFormActivate(id: string): Promise<{
  ok: true;
  active_form_id: string | null;
}> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/forms/activate", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id }),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    active_form_id: typeof r.active_form_id === "string" ? r.active_form_id : null,
  };
}

export async function apiXlsformFormDelete(id: string): Promise<{
  ok: true;
  active_form_id: string | null;
}> {
  const raw = await handle<unknown>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: headers(),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    active_form_id: typeof r.active_form_id === "string" ? r.active_form_id : null,
  };
}

export async function apiXlsformFormPublishRevision(
  id: string,
  expectedContentSha256: string,
): Promise<{
  ok: true;
  created: boolean;
  revision: XlsformInstrumentRevision;
  publication: XlsformFormPublication;
}> {
  const raw = await handle<unknown>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}/revisions`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ expected_content_sha256: expectedContentSha256 }),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  const revision = normalizeInstrumentRevision(r.revision);
  if (!revision) {
    throw new ApiError(
      "E_INVALID_RESPONSE",
      "El motor no devolvió una revisión de instrumento válida",
    );
  }
  return {
    ok: true,
    created: r.created === true,
    revision,
    publication: normalizeXlsformFormPublication(r.publication),
  };
}

export async function apiXlsformFormConfirmLogic(
  id: string,
  expectedContentSha256: string,
): Promise<{
  ok: true;
  source: XlsformFormSource | null;
  publication: XlsformFormPublication;
}> {
  const raw = await handle<unknown>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}/logic-confirmation`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ expected_content_sha256: expectedContentSha256 }),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    source: normalizeXlsformFormSource(r.source),
    publication: normalizeXlsformFormPublication(r.publication),
  };
}

/**
 * Declara (o retira con `declarada: false`) que la lógica y la limpieza de este
 * formulario se hicieron fuera de Prosecnur. Devuelve la procedencia nueva, que
 * el editor debe adoptar: su autosave manda la procedencia y una copia vieja
 * revertiría el estado en el servidor.
 */
export async function apiXlsformFormLogicaExterna(
  id: string,
  declaracion: DeclaracionLogicaExterna,
): Promise<{
  ok: true;
  source: XlsformFormSource | null;
  publication: XlsformFormPublication;
}> {
  const body: DeclaracionLogicaExterna = { declarada: declaracion.declarada !== false };
  if (body.declarada) {
    const herramienta = declaracion.herramienta?.trim();
    const nota = declaracion.nota?.trim();
    if (herramienta) body.herramienta = herramienta;
    if (nota) body.nota = nota;
  }
  const raw = await handle<unknown>(
    await apiFetch(`/api/xlsform-editor/forms/${encodeURIComponent(id)}/logica-externa`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    source: normalizeXlsformFormSource(r.source),
    publication: normalizeXlsformFormPublication(r.publication),
  };
}

export type RuleInterpretation =
  | {
      ok: true;
      regla_parseada: {
	        when_var: string;
	        when_op: "eq" | "ne" | "in" | "not_in";
	        when_codes: string[];
	        actions: string[];
	        n_actions: number;
	      };
	      resolucion: {
	        when_var_label: string;
	        when_var_xlsform: string;
	        kobo_expr: string;
	        when_codes_resueltos: { code: string; label: string }[];
	        targets_resueltos: Array<
	          | { kind: "hide_question"; target: string; label: string }
	          | { kind: "hide_page"; page_id: string; page_label: string; preguntas: string[] }
	          | { kind: "jump_hidden_question"; target: string; label: string; jump_target: string; jump_target_label: string }
	          | { kind: "end_survey" }
	        >;
        choices_disponibles: Array<{
          code: string;
          position: number;
          label: string;
          is_other: boolean;
          is_none: boolean;
        }>;
      };
      texto_humano: string;
      diagrama: {
        origen: { id: string; label: string; condicion: string };
        edges: Array<{ target_id: string; target_label: string; action: string }>;
      };
      warnings: string[];
    }
  | { ok: false; error: string };

// jsonlite (R) serializa vectores de 1 elemento como string suelto en lugar
// de array. Esto rompe cualquier `.map()` en el frontend. El helper coerce
// a array siempre.
function ensureArray<T = unknown>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v == null) return [];
  return [v as T];
}

export async function apiXlsformEditorSmInterpretRule(
  regla: string,
	  opts: {
	    survey_id?: string;
		    workbook?: XlsformEditorWorkbook | null;
		    paginas?: Record<string, string[]>;
		    paginas_labels?: Record<string, string>;
		    choice_order_overrides?: Record<string, string[]>;
		    choice_code_maps?: ChoiceCodeMap[];
	  } = {},
): Promise<RuleInterpretation> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/sm-interpret-rule", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
	        regla,
	        workbook: opts.workbook ?? undefined,
	        survey_id: opts.survey_id ?? "",
	        paginas: opts.paginas ?? {},
	        paginas_labels: opts.paginas_labels ?? {},
	        choice_order_overrides: opts.choice_order_overrides ?? {},
	        choice_code_maps: opts.choice_code_maps ?? [],
	      }),
    }),
  );
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.ok !== true) {
    return { ok: false, error: String(r.error ?? "No pude interpretar la regla.") };
  }
  // Normalizar arrays que jsonlite puede haber colapsado a scalar (1 item).
  const reglaP = (r.regla_parseada ?? {}) as Record<string, unknown>;
  const reso = (r.resolucion ?? {}) as Record<string, unknown>;
  const diag = (r.diagrama ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    regla_parseada: {
	      when_var: String(reglaP.when_var ?? ""),
	      when_op: (reglaP.when_op ?? "eq") as "eq" | "ne" | "in" | "not_in",
	      when_codes: ensureArray<string>(reglaP.when_codes).map((x) => String(x)),
	      actions: ensureArray<string>(reglaP.actions).map((x) => String(x)),
	      n_actions: Number(reglaP.n_actions ?? 0),
	    },
	    resolucion: {
	      when_var_label: String(reso.when_var_label ?? ""),
	      when_var_xlsform: String(reso.when_var_xlsform ?? ""),
	      kobo_expr: String(reso.kobo_expr ?? ""),
	      when_codes_resueltos: ensureArray<Record<string, unknown>>(reso.when_codes_resueltos).map((c) => ({
	        code: String(c.code ?? ""),
	        label: String(c.label ?? ""),
      })),
      targets_resueltos: ensureArray<Record<string, unknown>>(reso.targets_resueltos).map((t) => {
        const kind = String(t.kind ?? "");
        if (kind === "hide_question") {
          return { kind: "hide_question" as const, target: String(t.target ?? ""), label: String(t.label ?? "") };
        }
	        if (kind === "hide_page") {
	          return {
	            kind: "hide_page" as const,
            page_id: String(t.page_id ?? ""),
            page_label: String(t.page_label ?? ""),
	            preguntas: ensureArray<string>(t.preguntas).map((x) => String(x)),
	          };
	        }
	        if (kind === "jump_hidden_question") {
	          return {
	            kind: "jump_hidden_question" as const,
	            target: String(t.target ?? ""),
	            label: String(t.label ?? ""),
	            jump_target: String(t.jump_target ?? ""),
	            jump_target_label: String(t.jump_target_label ?? ""),
	          };
	        }
	        return { kind: "end_survey" as const };
	      }),
      choices_disponibles: ensureArray<Record<string, unknown>>(reso.choices_disponibles).map((c) => ({
        code: String(c.code ?? ""),
        position: Number(c.position ?? 0),
        label: String(c.label ?? ""),
        is_other: c.is_other === true || c.is_other === "TRUE",
        is_none: c.is_none === true || c.is_none === "TRUE",
      })),
    },
    texto_humano: String(r.texto_humano ?? ""),
    diagrama: {
      origen: {
        id: String((diag.origen as Record<string, unknown> | undefined)?.id ?? ""),
        label: String((diag.origen as Record<string, unknown> | undefined)?.label ?? ""),
        condicion: String((diag.origen as Record<string, unknown> | undefined)?.condicion ?? ""),
      },
      edges: ensureArray<Record<string, unknown>>(diag.edges).map((e) => ({
        target_id: String(e.target_id ?? ""),
        target_label: String(e.target_label ?? ""),
        action: String(e.action ?? ""),
      })),
    },
    warnings: ensureArray<string>(r.warnings).map((w) => String(w)),
  };
}

export async function apiXlsformEditorSmApplyLogic(
  workbook: XlsformEditorWorkbook,
  reglas: string,
  paginas: Record<string, string[]> = {},
  choice_order_overrides: Record<string, string[]> = {},
  sourceName = "XLSForm actual",
  choice_code_maps: ChoiceCodeMap[] = [],
  replace_existing = false,
): Promise<XlsformEditorPayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/sm-apply-logic", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        workbook,
        reglas,
	        paginas,
		        choice_order_overrides,
		        source_name: sourceName,
		        choice_code_maps,
		        replace_existing,
		      }),
    }),
  );
  return normalizeEditorPayload(raw);
}

export async function apiXlsformEditorImportSurveyMonkeyWithLogic(
  file_id: string | null,
  reglas: string,
  paginas: Record<string, string[]>,
  paginas_labels: Record<string, string>,
  lang = "es",
  smApi?: {
    survey_id: string;
    expected_definition_sha256?: string;
    expected_translation_profile?: string;
  },
  choice_order_overrides?: Record<string, string[]>,
  choice_code_maps: ChoiceCodeMap[] = [],
): Promise<EditorPayloadWithHallazgos> {
  const raw = await handle<unknown>(
    await apiFetch("/api/xlsform-editor/import-surveymonkey-with-logic", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        file_id: file_id ?? "",
        reglas,
        paginas,
        paginas_labels,
        lang,
        survey_id: smApi?.survey_id ?? "",
        expected_definition_sha256: smApi?.expected_definition_sha256 ?? "",
        expected_translation_profile: smApi?.expected_translation_profile ?? "",
        choice_order_overrides: choice_order_overrides ?? {},
        choice_code_maps,
      }),
    })
  );
  const base = normalizeEditorPayload(raw);
  const r = (raw ?? {}) as Record<string, unknown>;
  // ensureArray cubre el caso de jsonlite-collapsed-to-scalar (1 hallazgo).
  const hallazgosRaw = ensureArray<Record<string, unknown>>(r.hallazgos);
  return {
    ...base,
    hallazgos: hallazgosRaw.map((h) => ({
      target: String(h.target ?? ""),
      severity: (h.severity === "info" ? "info" : "warn") as "warn" | "info",
      kind: (h.kind === "baja_completitud" ? "baja_completitud" : "regla_violada") as Hallazgo["kind"],
      mensaje: String(h.mensaje ?? ""),
      coverage_oculta: h.coverage_oculta == null ? null : Number(h.coverage_oculta),
      tasa_respuesta: h.tasa_respuesta == null ? null : Number(h.tasa_respuesta),
      inconsistencias: ensureArray<number>(h.inconsistencias).map((n) => Number(n)),
    })),
  };
}

export function normalizeSurveyMonkeyLogicState(value: unknown): SurveyMonkeyLogicState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const rulesRaw = Array.isArray(raw.advanced_rules)
    ? raw.advanced_rules
    : Array.isArray(raw.rules)
      ? raw.rules
      : [];
  const visualRaw = Array.isArray(raw.visual_rules) ? raw.visual_rules : [];
  const overridesRaw = raw.choice_order_overrides;
  const choice_order_overrides: Record<string, string[]> = {};
  if (overridesRaw && typeof overridesRaw === "object" && !Array.isArray(overridesRaw)) {
    for (const [key, val] of Object.entries(overridesRaw as Record<string, unknown>)) {
      choice_order_overrides[key] = Array.isArray(val) ? val.map((item) => String(item)) : [];
    }
  }
  const choice_code_maps = normalizeChoiceCodeMaps(raw.choice_code_maps ?? raw.choiceCodeMaps);
  const rules = rulesRaw
    .map((item) => {
      const r = (item ?? {}) as Record<string, unknown>;
      return {
        id: String(r.id ?? ""),
        texto: String(r.texto ?? ""),
        texto_humano: String(r.texto_humano ?? ""),
        kobo_expr: r.kobo_expr == null ? undefined : String(r.kobo_expr),
      };
    })
    .filter((rule) => rule.texto.trim());
  const visual_rules: SurveyMonkeyVisualLogicRule[] = visualRaw
    .map((item) => {
      const r = (item ?? {}) as Record<string, unknown>;
      const choicesRaw = Array.isArray(r.choices) ? r.choices : [];
      return {
        id: String(r.id ?? ""),
        variableRef: String(r.variableRef ?? r.variable_ref ?? ""),
        variableLabel: String(r.variableLabel ?? r.variable_label ?? ""),
        choices: choicesRaw.map((choice) => {
          const c = (choice ?? {}) as Record<string, unknown>;
          return {
            choiceName: String(c.choiceName ?? c.choice_name ?? ""),
            choiceLabel: String(c.choiceLabel ?? c.choice_label ?? ""),
            choiceIndex: Number(c.choiceIndex ?? c.choice_index ?? 0),
            action: normalizeSurveyMonkeyVisualAction(c.action),
          };
        }),
      };
    })
    .filter((rule) => rule.variableRef.trim());
  if (!rules.length && !visual_rules.length && Object.keys(choice_order_overrides).length === 0 && choice_code_maps.length === 0) return null;
  return { rules, advanced_rules: rules, visual_rules, choice_order_overrides, choice_code_maps };
}

function normalizeChoiceCodeMaps(value: unknown): ChoiceCodeMap[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const raw = (item ?? {}) as Record<string, unknown>;
      const mappingsRaw = Array.isArray(raw.mappings) ? raw.mappings : [];
      return {
        variable: String(raw.variable ?? ""),
        label: String(raw.label ?? ""),
        type: String(raw.type ?? ""),
        list_name: String(raw.list_name ?? raw.listName ?? ""),
        status: String(raw.status ?? ""),
        high_confidence: Boolean(raw.high_confidence ?? raw.highConfidence),
        requires_confirmation: Boolean(raw.requires_confirmation ?? raw.requiresConfirmation),
        mappings: mappingsRaw.map((mapping) => {
          const m = (mapping ?? {}) as Record<string, unknown>;
          return {
            source_code: String(m.source_code ?? m.sourceCode ?? ""),
            source_column: String(m.source_column ?? m.sourceColumn ?? ""),
            source_label: String(m.source_label ?? m.sourceLabel ?? ""),
            xls_code: String(m.xls_code ?? m.xlsCode ?? ""),
            xls_label: String(m.xls_label ?? m.xlsLabel ?? ""),
            match: String(m.match ?? ""),
          };
        }),
      };
    })
    .filter((map) => map.variable && map.mappings.length > 0);
}

function normalizeSurveyMonkeyVisualAction(value: unknown): SurveyMonkeyVisualLogicAction {
  if (!value || typeof value !== "object") return { kind: "none" };
  const raw = value as Record<string, unknown>;
  const kind = String(raw.kind ?? "none");
  if (kind === "page_top") {
    return {
      kind: "page_top",
      pageId: String(raw.pageId ?? raw.page_id ?? ""),
      pageLabel: String(raw.pageLabel ?? raw.page_label ?? ""),
    };
  }
  if (kind === "question") {
    return {
      kind: "question",
      pageId: String(raw.pageId ?? raw.page_id ?? ""),
      pageLabel: String(raw.pageLabel ?? raw.page_label ?? ""),
      targetRef: String(raw.targetRef ?? raw.target_ref ?? ""),
      targetLabel: String(raw.targetLabel ?? raw.target_label ?? ""),
    };
  }
  if (kind === "end") return { kind: "end" };
  return { kind: "none" };
}

export async function apiXlsformEditorExport(
  workbook: XlsformEditorWorkbook,
  filename?: string,
  source?: XlsformEditorPayload["source"] | null,
  options?: { include_app_columns?: boolean },
) {
  const safeSource = normalizeXlsformFormSource(source);
  // ADR 0133: el kit de entregables lee de la respuesta, tal cual, el nombre y la copia junto al proyecto.
  return handle<{
    ok: true;
    file_id: string;
    original_name: string;
    size: number;
  } & CamposDeEntregable>(
    await apiFetch("/api/xlsform-editor/export", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ workbook, filename, source: safeSource, options }),
    })
  );
}

/**
 * `options` de export-pdf y export-word (ambos comparten el modelo del motor).
 * El título impreso lo toma el backend de `settings.form_title`; `title` sólo
 * existe para llamadas que quieran forzarlo. Los campos opcionales se omiten
 * cuando valen su default del motor.
 */
export type XlsformPaperExportOptions = {
  title?: string;
  /** Portada (L36 · D-L36-5): «institución · periodo» bajo el título. */
  institution?: string;
  period?: string;
  /** Portada: encuestador, fecha y supervisor con línea para escribir. */
  control_block?: boolean;
  footer_title?: string;
  columns?: 1 | 2 | "auto";
  logic_language?: "saltos" | "condiciones";
  show_questionnaire_number?: boolean;
  /** Título pequeño repetido en la cabecera de cada página (default true). */
  show_header_title?: boolean;
  matrix_layout?: "full" | "column";
  consent_var?: string;
  matrix_groups?: Array<{ members: string[]; tenor?: string; special?: string; header?: string }>;
  /** Más opciones que esto → la pregunta se imprime como campo codificado (motor: 18, mínimo 4). */
  max_options_per_question?: number;
  /** true = sin la banda «INSTRUCCIONES» por defecto cuando no hay intro en la hoja paper. */
  no_default_intro?: boolean;
  /** false = las escalas Likert se imprimen en lista, no en fila (default true en el motor). */
  likert_horizontal?: boolean;
};

/** Resultado de exportar el formulario a papel: `result_data` del job, con los campos del registro (ADR 0133). */
export type XlsformPaperExportResult = CamposDeEntregable & {
  ok: true;
  file_id: string;
  original_name: string;
  size: number;
  summary: {
    n_blocks: number;
    n_questions: number;
    n_sections: number;
    n_matrices: number;
  };
  warnings: string[];
};

/** Job lanzado por export-pdf/export-word (forma JobStart; `kind` es
 *  "xlsform_editor.formulario_pdf" o "xlsform_editor.formulario_word"). */
export type XlsformPaperExportJobStart = JobStart;

function normalizePaperExportJobStart(data: unknown): XlsformPaperExportJobStart {
  const raw = (data ?? {}) as Partial<JobStart>;
  const jobId = typeof raw.job_id === "string" ? raw.job_id.trim() : "";
  if (!jobId) {
    throw new ApiError(
      "E_EXPORT_JOB_START",
      "El servidor no devolvió el trabajo de exportación. Reintenta.",
    );
  }
  return { ok: true, job_id: jobId, kind: typeof raw.kind === "string" ? raw.kind : "" };
}

/**
 * `result_data` de un job de exportación terminado («done»). Un error de
 * dominio embebido ({ok:false, error:{code,…}}) se relanza como ApiError,
 * igual que en el camino síncrono; un payload sin archivo también.
 */
export function normalizeXlsformPaperExportResult(data: unknown): XlsformPaperExportResult {
  const domainError = jobResultDomainError(data);
  if (domainError) throw new ApiError(domainError.code, domainError.message);
  const raw = (data ?? {}) as Partial<Omit<XlsformPaperExportResult, "summary" | "warnings">> & {
    summary?: Record<string, unknown>;
    warnings?: unknown;
  };
  const fileId = typeof raw.file_id === "string" ? raw.file_id : "";
  if (raw.ok !== true || !fileId) {
    throw new ApiError(
      "E_EXPORT_JOB_RESULT",
      "La exportación terminó sin archivo. Reintenta.",
    );
  }
  const summary: Record<string, unknown> = raw.summary && typeof raw.summary === "object" ? raw.summary : {};
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    ...camposDeEntregable(raw),
    ok: true,
    file_id: fileId,
    original_name: typeof raw.original_name === "string" && raw.original_name ? raw.original_name : fileId,
    size: num(raw.size),
    summary: {
      n_blocks: num(summary.n_blocks),
      n_questions: num(summary.n_questions),
      n_sections: num(summary.n_sections),
      n_matrices: num(summary.n_matrices),
    },
    // El unboxed-JSON de R entrega un vector de largo 1 como string suelto.
    warnings: (Array.isArray(raw.warnings) ? raw.warnings : typeof raw.warnings === "string" ? [raw.warnings] : [])
      .filter((w): w is string => typeof w === "string" && w.trim() !== ""),
  };
}

async function startPaperExport(
  path: "/api/xlsform-editor/export-pdf" | "/api/xlsform-editor/export-word" | "/api/xlsform-editor/word-visor",
  workbook: XlsformEditorWorkbook,
  filename: string | undefined,
  options: XlsformPaperExportOptions,
  previa = false,
): Promise<XlsformPaperExportJobStart> {
  const data = await handle<unknown>(
    await apiFetch(path, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(previa ? { workbook, filename, options, previa: true } : { workbook, filename, options }),
    })
  );
  return normalizePaperExportJobStart(data);
}

/**
 * El mismo PDF, pedido como vista previa del Impreso: el motor lo registra sin
 * copiarlo a Entregables (ADR 0133), así ver la previa no deja un archivo.
 */
export async function apiXlsformEditorPreviaPdf(
  workbook: XlsformEditorWorkbook,
  filename?: string,
  options: XlsformPaperExportOptions = {},
) {
  return startPaperExport("/api/xlsform-editor/export-pdf", workbook, filename, options, true);
}

/**
 * Lanza la exportación del cuestionario a PDF como job. El resultado se
 * pollea por GET /api/jobs/<job_id> y, al terminar, `result_data` se lee con
 * `normalizeXlsformPaperExportResult` (no por /api/jobs/<id>/result: el
 * archivo queda registrado y se descarga por /api/files/<file_id>/download).
 */
export async function apiXlsformEditorExportPdf(
  workbook: XlsformEditorWorkbook,
  filename?: string,
  options: XlsformPaperExportOptions = {},
) {
  return startPaperExport("/api/xlsform-editor/export-pdf", workbook, filename, options);
}

/**
 * Exporta el MISMO cuestionario en formato Word (.docx), también como job.
 * Reutiliza el modelo del PDF en el backend, así que acepta las mismas
 * `options` y su `result_data` tiene la misma forma.
 */
export async function apiXlsformEditorExportWord(
  workbook: XlsformEditorWorkbook,
  filename?: string,
  options: XlsformPaperExportOptions = {},
) {
  return startPaperExport("/api/xlsform-editor/export-word", workbook, filename, options);
}

/**
 * L36 · DOC.2: el Word del cuestionario como páginas reales y el mapa pregunta → página. Mismo cuerpo y misma forma
 * de job que export-word; el `result_data` trae además `paginas` (data URI PNG) y `mapa`.
 */
export async function apiXlsformEditorWordVisor(
  workbook: XlsformEditorWorkbook,
  filename?: string,
  options: XlsformPaperExportOptions = {},
) {
  return startPaperExport("/api/xlsform-editor/word-visor", workbook, filename, options);
}

export type XlsformWordVisor = {
  paginas: string[];
  /** Página (desde 1) en que empieza cada número impreso; `null` si no se encontró. */
  mapa: XlsformWordVisorPregunta[];
};

export type XlsformWordVisorPregunta = {
  numero: string;
  pagina: number | null;
  /** Variable de la pregunta (L36 · DOC.3): con ella se abre su fila en el editor. */
  nombre: string;
  /** Dónde está sobre su página, en fracciones (0–1) del ancho y el alto; `null` si no se ubicó. */
  caja: { x: number; y: number; ancho: number; alto: number } | null;
};

function cajaValida(raw: unknown): XlsformWordVisorPregunta["caja"] {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
  const caja = { x: n(c.x), y: n(c.y), ancho: n(c.ancho), alto: n(c.alto) };
  const ok = Object.values(caja).every((v) => v >= 0 && v <= 1.01) && caja.ancho > 0 && caja.alto > 0;
  return ok ? caja : null;
}

/** Normalizador defensivo de las páginas y el mapa del visor del Word. */
export function normalizeXlsformWordVisor(raw: unknown): XlsformWordVisor {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const paginas = Array.isArray(r.paginas)
    ? r.paginas.filter((p): p is string => typeof p === "string" && p.startsWith("data:image/"))
    : [];
  const mapa = Array.isArray(r.mapa)
    ? r.mapa.flatMap((m) => {
        if (!m || typeof m !== "object") return [];
        const o = m as Record<string, unknown>;
        const numero = typeof o.numero === "string" ? o.numero.trim() : "";
        if (!numero) return [];
        const pagina = typeof o.pagina === "number" && Number.isInteger(o.pagina) && o.pagina >= 1 && o.pagina <= paginas.length
          ? o.pagina
          : null;
        const nombre = typeof o.nombre === "string" ? o.nombre.trim() : "";
        return [{ numero, pagina, nombre, caja: pagina === null ? null : cajaValida(o.caja) }];
      })
    : [];
  return { paginas, mapa };
}

/**
 * Diagnostic estructural devuelto por el validador de R. La forma coincide
 * con `BuilderDiagnostic` del frontend para que el badge pueda renderizarlos
 * directo, sin transformación. `rowIndex` y `catalogName` son opcionales.
 */
export type XlsformEditorRemoteDiagnostic = {
  id: string;
  /**
   * `error` es el que impide publicar una revisión: el validador de R lo
   * reserva para los defectos que hacen que el instrumento no se pueda
   * interpretar (names ambiguos, catálogos inexistentes, grupos descuadrados,
   * form_id ausente). `warn` e `info` se muestran pero no bloquean.
   */
  level: "error" | "warn" | "info";
  title: string;
  detail: string;
  rowIndex?: number;
  catalogName?: string;
};

/**
 * Llama al validador estructural en R. El frontend lo invoca debounced
 * (~1 s después de la última edición) para refrescar diagnostics que
 * conviene calcular en R (balance de begin/end, integridad de catálogos,
 * regex de form_id, etc.).
 */
/** `formId`: con él, el servidor avisa también si el borrador perdió nombres ya publicados. */
export async function apiXlsformEditorValidate(workbook: XlsformEditorWorkbook, formId?: string | null) {
  return handle<{
    ok: true;
    diagnostics: XlsformEditorRemoteDiagnostic[];
    count: number;
  }>(
    await apiFetch("/api/xlsform-editor/validate", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(formId ? { workbook, form_id: formId } : { workbook }),
    })
  );
}

export async function apiCargaInstrumento(file_id: string) {
  return handle<{
    ok: true;
    resumen: {
      n_preguntas: number;
      n_calculos?: number;
      n_notas?: number;
      n_filas_survey?: number;
      n_secciones: number;
      secciones: string[];
      n_listas_opciones: number;
    };
    trabajo?: TrabajoConservado | null;
    /** El formulario no calza con las respuestas de la base, que sigue con el anterior. */
    pendiente?: { causa: string } | null;
  }>(
    await apiFetch("/api/carga/instrumento", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ file_id }),
    })
  );
}

/** Usa en Carga el formulario del editor del mismo proyecto, sin exportarlo y volver a subirlo. */
export async function apiCargaInstrumentoDelEditor(form_id: string) {
  return handle<Awaited<ReturnType<typeof apiCargaInstrumento>> & { file_id: string; original_name: string }>(
    await apiFetch("/api/carga/instrumento/desde-editor", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ form_id }),
    })
  );
}

export type Seccion = {
  name: string;
  label: string;
  is_repeat: boolean;
  is_conditional: boolean;
  relevant: string | null;
  prefix: string;
  // Grupos repetibles: expresión `repeat_count` cruda (p.ej. `count-selected(${services})`)
  // y las variables que la gobiernan (["services"]). Ausente en instrumentos viejos.
  repeat_count?: string | null;
  repeat_count_vars?: string[];
};

export type Pregunta = {
  row_index?: number;
  name: string;
  label: string;
  hint?: string;
  appearance?: string;
  tipo: string;
  type_raw?: string;
  list_name?: string;
  seccion: string;
  required: boolean;
  relevant: boolean;
  constraint: boolean;
  calculate: boolean;
  choice_filter?: boolean;
  relevant_expr?: string | null;
  constraint_expr?: string | null;
  calculation_expr?: string | null;
  choice_filter_expr?: string | null;
  choices?: Array<{ name: string; label: string }>;
};

export async function apiInstrumentoEstructura(base?: string) {
  const trimmed = (base ?? "").trim();
  const qs = trimmed ? `?base=${encodeURIComponent(trimmed)}` : "";
  return handle<{ secciones: Seccion[]; preguntas: Pregunta[] }>(
    await apiFetch(`/api/carga/instrumento/estructura${qs}`, { headers: headers() })
  );
}

export type ChoiceCodeMapItem = {
  source_code: string;
  source_column: string;
  source_label: string;
  xls_code: string;
  xls_label: string;
  match: string;
};

export type ChoiceCodeMap = {
  variable: string;
  label: string;
  type: string;
  list_name: string;
  status: string;
  high_confidence: boolean;
  requires_confirmation: boolean;
  mappings: ChoiceCodeMapItem[];
};

export type ChoiceCodeMapReview = {
  applied: boolean;
  requires_confirmation: boolean;
  n_questions: number;
  maps: ChoiceCodeMap[];
};

export async function apiCargaData(file_id: string) {
  const raw = await handle<{
    ok: true;
    preview: {
      n_filas: number;
      n_columnas: number;
      columnas: { nombre: string; tipo: string; origen?: "xlsform" | "extra" }[];
      normalizacion?: {
        applied: boolean;
        aliases: number;
        select_multiple: number;
        single_child_collapses?: number;
        dropped_columns: number;
        xlsform_columns?: number;
        extra_columns?: number;
        alias_columns?: Record<string, string>;
        select_multiple_columns?: Record<string, string[]>;
        single_child_collapse_columns?: Record<string, string>;
        choice_code_maps?: ChoiceCodeMapReview;
      };
      compatibilidad?: {
        applied: boolean;
        ok: boolean | null;
        status: string;
        expected_columns?: number;
        matched_columns: number;
        missing_columns: string[];
        extra_columns: string[];
        n_missing?: number;
        n_extra?: number;
        message: string;
      };
      preview_filas: Record<string, unknown>[];
    };
    cambios?: unknown;
    trabajo?: TrabajoConservado | null;
  }>(
    await apiFetch("/api/carga/data", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ file_id }),
    })
  );
  // Al reemplazar: qué cambió y si hay que volver a adaptar la codificación.
  return { ...raw, cambios: normalizarCambiosDeRespuestas(raw.cambios) };
}

export type CargaUniverseFilterConfig = {
  version: 1;
  enabled: boolean;
  variable: string;
  real_values: string[];
  test_values: string[];
  missing_policy: "exclude";
  unassigned_policy: "unclassified";
};

export type CargaUniverseVariable = {
  variable: string;
  /** El enunciado del formulario; "" si no lo tiene. */
  label?: string;
  type?: string | null;
  n_distinct?: number;
};

export type CargaUniverseObservedValue = {
  value: string;
  /** La etiqueta de la opción en el formulario; "" si no la tiene. */
  label?: string;
  count: number;
  missing?: boolean;
};

export type CargaUniverseSummary = {
  total: number;
  included: number;
  excluded_test: number;
  excluded_unclassified: number;
};

export type CargaUniverseFilterState = {
  ok: true;
  base_nombre: string | null;
  config: CargaUniverseFilterConfig;
  summary: CargaUniverseSummary | null;
  variable_inventory: CargaUniverseVariable[];
  observed_values: CargaUniverseObservedValue[];
  inherited_from?: string | null;
  read_only?: boolean;
  applied_at?: string | null;
  warnings?: string[];
};

export type CargaUniverseFilterPreview = {
  ok: true;
  base_nombre: string | null;
  config?: CargaUniverseFilterConfig;
  summary: CargaUniverseSummary;
  observed_values: CargaUniverseObservedValue[];
  warnings?: string[];
  trabajo?: EfectoDelUniverso | null;
};

function cargaUniverseFilterQuery(baseNombre?: string | null) {
  const trimmed = String(baseNombre ?? "").trim();
  return trimmed ? `?base_nombre=${encodeURIComponent(trimmed)}` : "";
}

export async function apiCargaUniverseFilterGet(baseNombre?: string | null) {
  return handle<CargaUniverseFilterState>(
    await apiFetch(`/api/carga/universe-filter${cargaUniverseFilterQuery(baseNombre)}`, {
      headers: headers(),
    }),
  );
}

export async function apiCargaUniverseFilterPreview(
  config: CargaUniverseFilterConfig,
  baseNombre?: string | null,
) {
  return handle<CargaUniverseFilterPreview>(
    await apiFetch("/api/carga/universe-filter/preview", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        base_nombre: String(baseNombre ?? "").trim() || null,
        config,
      }),
    }),
  );
}

export async function apiCargaUniverseFilterApply(
  config: CargaUniverseFilterConfig,
  baseNombre?: string | null,
) {
  return handle<CargaUniverseFilterState>(
    await apiFetch("/api/carga/universe-filter", {
      method: "PUT",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        base_nombre: String(baseNombre ?? "").trim() || null,
        config,
      }),
    }),
  );
}

export type CargaPlatformProvider = "surveymonkey" | "kobo";

export type KoboSourceSpec = {
  asset_uid: string;
  base_url: string;
  connection_profile_id: string;
  version_id: string;
  date_modified: string;
  deployment_active: boolean;
  total_remote: number;
  imported_at: string;
  xlsform_file_id: string;
  data_file_id: string;
  source_title?: string;
  source_alias?: string;
};

export type KoboIndependentAssetInput = {
  asset_uid: string;
  title?: string;
  name?: string;
  label?: string;
  source_alias?: string;
  source_title?: string;
  source_channel?: string;
  channel?: string;
  collection_strategy?: string;
  base_url?: string;
  connection_profile_id?: string;
};

export type CargaPlatformImportResult = {
  ok: true;
  provider: CargaPlatformProvider;
  xlsform_file_id: string;
  data_file_id: string;
  source: Record<string, unknown> | KoboSourceSpec;
  resumen: Awaited<ReturnType<typeof apiCargaInstrumento>>["resumen"];
  preview: Awaited<ReturnType<typeof apiCargaData>>["preview"];
  estudio?: EstudioPayload | null;
};

export type CargaImportSurveyMonkeyPayload = {
  survey_id: string;
  title?: string;
  base_url?: string;
  connection_profile_id?: string;
  source_alias?: string;
  source_channel?: string;
  response_statuses?: string[];
  keep_missing_status?: boolean;
};

export type CargaImportKoboPayload = {
  asset_uid: string;
  title?: string;
  base_url?: string;
  connection_profile_id?: string;
};

export type KoboIndependentImportResult = {
  ok: true;
  provider: "kobo";
  processing_mode: "independent_siblings";
  active_base: string | null;
  bases: EstudioBase[];
  n_bases: number;
  estudio: EstudioPayload;
  xlsform_logic_sync?: EstudioLogicSyncResult | null;
};

export async function apiCargaImportSurveyMonkey(
  payload: CargaImportSurveyMonkeyPayload,
): Promise<CargaPlatformImportResult> {
  return handle<CargaPlatformImportResult>(
    await apiFetch("/api/carga/platform/surveymonkey/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

/** Variante async (contrato c8b2a644): responde el handle del job de
 *  inmediato; result_data al completar = mismo payload que la síncrona. */
export async function apiCargaImportSurveyMonkeyAsync(payload: CargaImportSurveyMonkeyPayload) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/surveymonkey/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

/** «Bases separadas»: la encuesta entra como una base NUEVA con `base_name` (carga_platform_separate.R); job async. */
export async function apiCargaImportSurveyMonkeySeparadaAsync(payload: CargaImportSurveyMonkeyPayload & { base_name: string }) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/surveymonkey/import-separate", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

/** «Bases separadas» con Kobo: el proyecto entra como base NUEVA con `base_name` (carga_platform_separate.R); job async. */
export async function apiCargaImportKoboSeparadaAsync(payload: CargaImportKoboPayload & { base_name: string }) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/kobo/import-separate", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

/** «Agregar otra fuente a esta base»: suma una encuesta SurveyMonkey a una base existente (mismo actor, otra vía). */
export async function apiCargaAgregarFuenteSm(payload: { base_name: string; survey_id: string; title?: string; source_channel?: string; connection_profile_id?: string }) {
  return handle<{ ok: true; base_name: string; n_filas: number; n_nuevas: number; n_fuentes: number; agregadas: Array<{ fuente: string; base: string; etiqueta: string }>; estudio: EstudioPayload }>(
    await apiFetch("/api/carga/platform/surveymonkey/add-source", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

export type VistaPreviaFuente = {
  ok: true;
  base_name: string;
  titulo: string;
  n_emparejadas: number;
  n_preguntas_base: number;
  extra: Array<{ variable: string; etiqueta: string }>;
  faltan: Array<{ variable: string; etiqueta: string }>;
};

/** Qué pasaría al unir una encuesta a una base: preguntas que calzan, que trae de más y que le faltan. No escribe. */
export async function apiCargaVistaPreviaFuenteSm(payload: { base_name: string; survey_id: string; title?: string; source_channel?: string; connection_profile_id?: string }) {
  return handle<VistaPreviaFuente>(
    await apiFetch("/api/carga/platform/surveymonkey/add-source/preview", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

export async function apiCargaImportKobo(
  payload: CargaImportKoboPayload,
): Promise<CargaPlatformImportResult> {
  return handle<CargaPlatformImportResult>(
    await apiFetch("/api/carga/platform/kobo/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

export async function apiCargaImportKoboAsync(payload: CargaImportKoboPayload) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/kobo/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

export async function apiCargaImportKoboIndependent(payload: {
  assets: KoboIndependentAssetInput[];
}) {
  return handle<KoboIndependentImportResult>(
    await apiFetch("/api/carga/platform/kobo/import-independent", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

export async function apiCargaImportKoboIndependentAsync(payload: {
  assets: KoboIndependentAssetInput[];
}) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/kobo/import-independent", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

export type KoboIndependentRefreshResult = {
  ok: true;
  provider: "kobo";
  processing_mode: "independent_siblings";
  active_base: string | null;
  results: Array<{
    ok: true;
    base_name: string;
    asset_uid: string;
    rows_before: number;
    rows_after: number;
    total_remote: number;
    xlsform_file_id: string;
    data_file_id: string;
    refreshed_at: string;
  }>;
  updated_bases: string[];
  n_updated_bases: number;
  bases?: EstudioBase[];
  estudio: EstudioPayload;
  message?: string;
};

export type CargaRefreshKoboIndependentPayload = {
  base_names?: string[];
  bases?: Array<string | { base_name?: string; nombre?: string; name?: string }>;
};

export async function apiCargaRefreshKoboIndependent(payload: CargaRefreshKoboIndependentPayload = {}) {
  return handle<KoboIndependentRefreshResult>(
    await apiFetch("/api/carga/platform/kobo/refresh-independent", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

export async function apiCargaRefreshKoboIndependentAsync(
  payload: CargaRefreshKoboIndependentPayload = {},
) {
  return handle<AsyncJobStart>(
    await apiFetch("/api/carga/platform/kobo/refresh-independent", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...payload, async: true }),
    }),
  );
}

export function normalizeKoboAssets(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const arr = Array.isArray(r.assets) ? r.assets as Record<string, unknown>[] : [];
  return {
    ok: true as const,
    count: Number(r.count ?? arr.length),
    assets: arr
      .map((item): MonitoreoKoboAssetItem => ({
        uid: String(item.uid ?? ""),
        name: String(item.name ?? item.uid ?? ""),
        version_id: item.version_id == null || item.version_id === "NA" ? "" : String(item.version_id),
        date_modified: item.date_modified == null || item.date_modified === "NA" ? null : String(item.date_modified),
        deployment_active: item.deployment_active === true,
        // Sólo si el backend los manda: no se inventan.
        submission_count: item.submission_count == null || item.submission_count === "NA" ? null : Number(item.submission_count),
        last_submission_time: item.last_submission_time == null || item.last_submission_time === "NA" ? null : String(item.last_submission_time),
      }))
      .filter((item) => item.uid),
  };
}

export async function apiCargaKoboAssets(
  base_url = "https://kf.kobotoolbox.org",
  limit = 100,
  options: { profile_id?: string; connection_profile_id?: string } = {},
) {
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/platform/kobo/assets", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        base_url,
        limit,
        profile_id: options.profile_id ?? options.connection_profile_id ?? "",
      }),
    }),
  );
  return normalizeKoboAssets(raw);
}

export async function apiCargaKoboDetectedSource() {
  return handle<(KoboSourceSpec & {
    ok: true;
    detected: true;
    provider: "kobo";
    phase: string;
    name: string;
  }) | {
    ok: false;
    detected: false;
  }>(
    await apiFetch("/api/carga/platform/kobo/detected-source", {
      headers: headers(),
    }),
  );
}

export type CargaMonitoreoHandoffValidity =
  | "validation_status"
  | "status_var"
  | "status_candidate"
  | "all_rows"
  /** Aulas y telefónico: la regla del modo en Monitoreo, no una columna de estado. */
  | "monitoreo"
  | "";

/** Respuestas que no entran a la base, con la causa. */
export type RespuestasExcluidas = { motivo: string; respuestas: number };

/** Un público del estudio multiactor con todos sus canales reunidos. */
export type PublicoDelTraslado = {
  actor_key: string;
  actor: string;
  canales: string[];
  respuestas: number;
  efectivas: number;
  excluidas: RespuestasExcluidas[];
  /** Versiones publicadas que no declaran la encuesta de SurveyMonkey de este público. */
  formularios_sin_vinculo?: string[];
};

export type CargaMonitoreoHandoffSource = {
  source_id: string;
  label: string;
  kind: string;
  kobo_asset_uid: string;
  validity: CargaMonitoreoHandoffValidity | string;
  counts: { processable: number; total: number };
  excluidas?: RespuestasExcluidas[];
};

export type CargaMonitoreoHandoffStatus = {
  ok: true;
  detected: boolean;
  // "processable" (territorial) o "source" (general multi-fuente).
  universe: "processable" | "source" | string;
  counts: {
    processable: number;
    validada: number;
    revision: number;
    no_defendible: number;
    total: number;
  };
  source: {
    label: string;
    phase: string;
    kobo_asset_uid: string;
    // Camino general: fuente promovida y como se resolvio "valido".
    kind?: string;
    source_id?: string;
    validity?: CargaMonitoreoHandoffValidity | string;
    status_column?: string;
    // El instrumento de procesamiento SIEMPRE es local (subido por el usuario),
    // nunca de la API de Kobo. "needs_upload" = falta el XLSForm local y la UI
    // debe ofrecer subirlo. "local" = disponible. "none" = no aplica.
    instrument_source: "local" | "needs_upload" | "none";
    // TRUE solo cuando instrument_source === "local".
    instrument_available: boolean;
    // TRUE cuando falta el XLSForm local y la UI debe ofrecer subirlo.
    instrument_needs_upload: boolean;
  };
  // Fuentes promovibles del snapshot (camino general); vacio en territorial.
  sources?: CargaMonitoreoHandoffSource[];
  /** Modo multiactor: una fila por público. */
  publicos?: PublicoDelTraslado[];
  /** Fecha y hora del corte de Monitoreo. */
  corte?: string;
  already_promoted: boolean;
  existing_base:
    | { present: false }
    | {
        present: true;
        nombre: string;
        source_kind: string;
        is_territorial: boolean;
        n_filas: number;
      };
  base_nombre_sugerido: string;
};

export async function apiCargaMonitoreoHandoffStatus() {
  return handle<CargaMonitoreoHandoffStatus>(
    await apiFetch("/api/carga/monitoreo-handoff/status", {
      headers: headers(),
    }),
  );
}

export async function apiCargaMonitoreoHandoffPromote(
  payload: { universe?: string; base_nombre?: string; source_id?: string } = {},
) {
  const sourceId = payload.source_id?.trim();
  return handle<MonitoreoProcessingHandoffPromoteResult>(
    await apiFetch("/api/carga/monitoreo-handoff/promote", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        ...(payload.universe ? { universe: payload.universe } : {}),
        ...(payload.base_nombre ? { base_nombre: payload.base_nombre } : {}),
        ...(sourceId ? { source_id: sourceId } : {}),
      }),
    }),
  );
}

// ── Plan de ingreso de instrumentos publicados ─────────────────────────────
// Este estado vive antes de `s$estudio`: fija qué revisión inmutable corresponde
// a cada actor, pero no crea bases incompletas. `status` y los diagnósticos son
// siempre proyecciones del servidor; el cliente solo guarda las identidades y
// etiquetas editables mediante revisión optimista.
export type ProcessingIntakeStatus =
  | "instrument_ready"
  | "data_preview_ready"
  | "blocked"
  | "materialized"
  | "stale";

export type ProcessingIntakeBindingInput = {
  entry_id: string;
  /** Clave técnica inmutable del destino; nunca es el nombre visible. */
  base: string;
  base_label: string;
  actor_key: string;
  actor: string;
  instrument_revision_id: string;
};

export type ProcessingIntakeEntry = ProcessingIntakeBindingInput & {
  status: ProcessingIntakeStatus;
  form_id: string;
  latest_revision_id: string;
  blocking_reasons: ProcessingIntakeBlockingReason[];
};

export type ProcessingIntakeRevision = XlsformInstrumentRevision & {
  form_name: string;
  source_label: string;
  /** Procedencia congelada al publicar; actor_key nunca se infiere del nombre. */
  source: XlsformFormSource | null;
  is_latest: boolean;
  available: boolean;
  blocking_reasons: ProcessingIntakeBlockingReason[];
};

export type ProcessingIntakeBlockingReason = {
  code: string;
  message: string;
};

export type ProcessingIntakeValidationIssue = {
  code: string;
  message: string;
  entry_id: string;
};

export type ProcessingIntakeValidation = {
  valid: boolean;
  blockers: ProcessingIntakeValidationIssue[];
  warnings: ProcessingIntakeValidationIssue[];
  entries: ProcessingIntakeEntry[];
  max_entries: number;
};

export type ProcessingIntakePlan = {
  schema: "processing_intake/v1" | string;
  processing_mode: "independent_siblings" | string;
  family_id: string;
  revision: number;
  entries: ProcessingIntakeEntry[];
};

export type ProcessingIntakePayload = {
  ok: true;
  intake: ProcessingIntakePlan;
  revisions: ProcessingIntakeRevision[];
  validation: ProcessingIntakeValidation;
};

function processingIntakeRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function processingIntakeArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return Object.values(value as Record<string, unknown>);
  return [];
}

function processingIntakeString(value: unknown): string {
  return typeof value === "string" && value !== "NA" ? value : "";
}

function normalizeProcessingIntakeStatus(value: unknown): ProcessingIntakeStatus {
  if (
    value === "instrument_ready"
    || value === "data_preview_ready"
    || value === "materialized"
    || value === "stale"
  ) return value;
  return "blocked";
}

function normalizeProcessingIntakeBlockingReason(value: unknown): ProcessingIntakeBlockingReason | null {
  if (typeof value === "string" && value.trim()) {
    return { code: "E_PROCESSING_INTAKE_BLOCKED", message: value.trim() };
  }
  const row = processingIntakeRecord(value);
  const message = processingIntakeString(row.message) || processingIntakeString(row.detail);
  if (!message) return null;
  return {
    code: processingIntakeString(row.code) || "E_PROCESSING_INTAKE_BLOCKED",
    message,
  };
}

function normalizeProcessingIntakeBinding(value: unknown): ProcessingIntakeEntry | null {
  const row = processingIntakeRecord(value);
  const entryId = processingIntakeString(row.entry_id);
  const base = processingIntakeString(row.base);
  const actorKey = processingIntakeString(row.actor_key);
  if (!entryId || !base || !actorKey) return null;
  return {
    entry_id: entryId,
    base,
    base_label: processingIntakeString(row.base_label) || base,
    actor_key: actorKey,
    actor: processingIntakeString(row.actor) || actorKey,
    instrument_revision_id: processingIntakeString(row.instrument_revision_id),
    status: normalizeProcessingIntakeStatus(row.status),
    form_id: processingIntakeString(row.form_id),
    latest_revision_id: processingIntakeString(row.latest_revision_id),
    blocking_reasons: processingIntakeArray(row.blocking_reasons)
      .map(normalizeProcessingIntakeBlockingReason)
      .filter((reason): reason is ProcessingIntakeBlockingReason => reason != null),
  };
}

function normalizeProcessingIntakeRevision(value: unknown): ProcessingIntakeRevision | null {
  const row = processingIntakeRecord(value);
  const revision = normalizeInstrumentRevision(row);
  if (!revision) return null;
  return {
    ...revision,
    form_name: processingIntakeString(row.form_name) || processingIntakeString(row.name),
    source_label: processingIntakeString(row.source_label),
    source: normalizeXlsformFormSource(row.source),
    is_latest: row.is_latest === true || row.latest === true,
    available: row.available !== false,
    blocking_reasons: processingIntakeArray(row.blocking_reasons)
      .map(normalizeProcessingIntakeBlockingReason)
      .filter((reason): reason is ProcessingIntakeBlockingReason => reason != null),
  };
}

function normalizeProcessingIntakeIssue(value: unknown): ProcessingIntakeValidationIssue | null {
  if (typeof value === "string") {
    return { code: "E_PROCESSING_INTAKE_INVALID", message: value, entry_id: "" };
  }
  const row = processingIntakeRecord(value);
  const message = processingIntakeString(row.message) || processingIntakeString(row.detail);
  if (!message) return null;
  return {
    code: processingIntakeString(row.code) || "E_PROCESSING_INTAKE_INVALID",
    message,
    entry_id: processingIntakeString(row.entry_id),
  };
}

export function normalizeProcessingIntakePayload(value: unknown): ProcessingIntakePayload {
  const root = processingIntakeRecord(value);
  const intake = processingIntakeRecord(root.intake);
  const validation = processingIntakeRecord(root.validation);
  const entries = processingIntakeArray(intake.entries)
    .map(normalizeProcessingIntakeBinding)
    .filter((entry): entry is ProcessingIntakeEntry => entry != null);
  const revisions = processingIntakeArray(root.revisions)
    .map(normalizeProcessingIntakeRevision)
    .filter((revision): revision is ProcessingIntakeRevision => revision != null);
  const blockers = processingIntakeArray(validation.blockers)
    .map(normalizeProcessingIntakeIssue)
    .filter((issue): issue is ProcessingIntakeValidationIssue => issue != null);
  const warnings = processingIntakeArray(validation.warnings)
    .map(normalizeProcessingIntakeIssue)
    .filter((issue): issue is ProcessingIntakeValidationIssue => issue != null);
  const validatedEntries = processingIntakeArray(validation.entries)
    .map(normalizeProcessingIntakeBinding)
    .filter((entry): entry is ProcessingIntakeEntry => entry != null);
  const revision = Number(intake.revision);
  const maxEntries = Number(validation.max_entries);
  return {
    ok: true,
    intake: {
      schema: processingIntakeString(intake.schema) || "processing_intake/v1",
      processing_mode: processingIntakeString(intake.processing_mode) || "independent_siblings",
      family_id: processingIntakeString(intake.family_id),
      revision: Number.isFinite(revision) ? revision : 0,
      entries,
    },
    revisions,
    validation: {
      valid: typeof validation.valid === "boolean" ? validation.valid : blockers.length === 0,
      blockers,
      warnings,
      entries: validatedEntries,
      max_entries: Number.isFinite(maxEntries) ? maxEntries : 10,
    },
  };
}

function processingIntakeWireEntries(entries: ProcessingIntakeBindingInput[]) {
  return entries.map((entry) => ({
    entry_id: entry.entry_id,
    base: entry.base,
    base_label: entry.base_label,
    actor_key: entry.actor_key,
    actor: entry.actor,
    instrument_revision_id: entry.instrument_revision_id,
  }));
}

export async function apiCargaProcessingIntake(): Promise<ProcessingIntakePayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/processing-intake", { headers: headers() }),
  );
  return normalizeProcessingIntakePayload(raw);
}

export async function apiCargaProcessingIntakeSave(payload: {
  expected_revision: number;
  entries: ProcessingIntakeBindingInput[];
}): Promise<ProcessingIntakePayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/processing-intake", {
      method: "PUT",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        expected_revision: payload.expected_revision,
        entries: processingIntakeWireEntries(payload.entries),
      }),
    }),
  );
  return normalizeProcessingIntakePayload(raw);
}

export async function apiCargaProcessingIntakeValidate(payload: {
  expected_revision: number;
  entries: ProcessingIntakeBindingInput[];
}): Promise<ProcessingIntakePayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/processing-intake/validate", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        expected_revision: payload.expected_revision,
        entries: processingIntakeWireEntries(payload.entries),
      }),
    }),
  );
  return normalizeProcessingIntakePayload(raw);
}

// ── Handoff batch de acreditación desde Monitoreo ──────────────────────────
// El preview fija el intake y el cache persistido de Monitoreo. La promoción
// reutiliza esos pins y crea/reemplaza el lote completo; nunca una base aislada.
export type AcreditacionBatchPins = {
  intake_revision: number;
  family_id: string;
  cache_token: string;
  preview_fingerprint: string;
};

export type AcreditacionBatchEntry = {
  entry_id: string;
  base: string;
  base_label: string;
  actor_key: string;
  actor: string;
  instrument_revision_id: string;
  selected: number;
  excluded: number;
  status: "ready" | "blocked" | "already_materialized" | string;
  compatibility: {
    ok: boolean;
    message: string;
    missing_columns: string[];
    extra_columns: string[];
  };
  extras: Array<{ name: string; fill_pct: number; n_fill: number; kind: string }>;
  extras_checksum: string;
  blocking_reasons: ProcessingIntakeBlockingReason[];
};

export type AcreditacionBatchPreview = {
  ok: true;
  schema: "accreditation_processing_batch/v1" | string;
  detected: boolean;
  ready: boolean;
  replacement_required: boolean;
  already_materialized: boolean;
  pins: AcreditacionBatchPins;
  totals: { selected: number; excluded: number; total_rollup: number };
  entries: AcreditacionBatchEntry[];
  blockers: ProcessingIntakeBlockingReason[];
};

export type AcreditacionBatchPromoteResult = {
  ok: true;
  promoted: boolean;
  already_materialized: boolean;
  batch_id: string;
  base_names: string[];
  counts: Record<string, number>;
  estudio: EstudioPayload;
};

export async function apiCargaAcreditacionBatchPreview(): Promise<AcreditacionBatchPreview> {
  return handle<AcreditacionBatchPreview>(
    await apiFetch("/api/carga/monitoreo-handoff/preview-batch", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  );
}

export async function apiCargaAcreditacionBatchPromote(
  pins: AcreditacionBatchPins,
  confirmReplacement = false,
): Promise<AcreditacionBatchPromoteResult> {
  return handle<AcreditacionBatchPromoteResult>(
    await apiFetch("/api/carga/monitoreo-handoff/promote-batch", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        expected_intake_revision: pins.intake_revision,
        expected_family_id: pins.family_id,
        expected_cache_token: pins.cache_token,
        preview_fingerprint: pins.preview_fingerprint,
        confirm_replacement: confirmReplacement,
      }),
    }),
  );
}

// ── Aprobacion metodologica independiente por base ────────────────────────
export type ProcessingReleaseStatus = "pending" | "ready" | "approved" | "stale" | string;

export type ProcessingReleaseBlocker = {
  code: string;
  message: string;
};

export type ProcessingReleaseEntry = {
  base: string;
  base_label: string;
  actor: string;
  entry_id: string;
  family_id: string;
  instrument_revision_id: string;
  status: ProcessingReleaseStatus;
  ready: boolean;
  approved: boolean;
  input_fingerprint: string;
  blockers: ProcessingReleaseBlocker[];
  pins: Record<string, unknown>;
  release: null | {
    schema: "processing_release/v1" | string;
    release_id: string;
    processing_intake_entry_id: string;
    input_fingerprint: string;
    approved_at: string;
  };
};

export type ProcessingReleaseCatalog = {
  ok: true;
  schema: "processing_release_catalog/v1" | string;
  detected: boolean;
  family_id: string;
  active_base: string;
  all_approved: boolean;
  entries: ProcessingReleaseEntry[];
};

export async function apiProcessingReleases(): Promise<ProcessingReleaseCatalog> {
  return handle<ProcessingReleaseCatalog>(
    await apiFetch("/api/processing/releases", { headers: headers() }),
  );
}

export async function apiProcessingReleaseApprove(payload: {
  base: string;
  expected_input_fingerprint: string;
}): Promise<ProcessingReleaseCatalog> {
  return handle<ProcessingReleaseCatalog>(
    await apiFetch("/api/processing/releases/approve", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
}

// ── Revisión autoritativa de Carga ──────────────────────────────────────────
// Esta superficie reemplaza la lectura implícita de `active_base`: tanto la
// consulta como la persistencia reciben la misma base de manera explícita.
export type CargaReviewCompatibility = {
  applied: boolean;
  ok: boolean;
  status: string;
  missing_columns: string[];
  extra_columns: string[];
  matched_columns: number;
  expected_columns: number;
  n_missing: number;
  n_extra: number;
  message: string;
};

export type CargaReviewChoiceMapping = {
  status: string;
  pending: boolean;
  applied: boolean;
  requires_confirmation: boolean;
  n_questions: number;
  maps: ChoiceCodeMap[];
};

export type CargaReviewReconciliationExtra = {
  name: string;
  fill_pct: number;
  n_fill: number;
  kind: "con_datos" | "vacia";
  incluida: boolean;
  decision: string;
  /** Dato potencialmente personal: viene sin marcar por defecto. */
  personal?: DatoPersonal;
};

export type CargaReviewReconciliation = {
  extra: CargaReviewReconciliationExtra[];
  n_extra: number;
  n_incluidas: number;
  n_excluidas: number;
  n_pendientes: number;
  reviewed: boolean;
};

/**
 * Aviso de procedencia: la base se recolectó con más de una versión del
 * formulario. Llega en Carga —y no solo en Validación— porque acá todavía se
 * puede parar el campo. No entra en `ready`: advierte sobre cómo se recolectó,
 * no impide cargar. `null` cuando no hay nada que avisar.
 */
export type CargaReviewProcedencia = {
  columna: string;
  n_versiones: number;
  n_casos_afectados: number;
  n_casos: number;
  version_vigente: string;
  mensaje: string;
};

/**
 * Orden de opciones del editor en un import SurveyMonkey por API: qué
 * preguntas adoptaron los códigos del formulario del editor y cuáles no (con
 * su motivo). Advierte, no bloquea. `null` cuando no hay nada que declarar.
 */
export type CargaReviewOrdenEditor = {
  adoptadas: string[];
  omitidas: Array<{ variable: string; motivo: string }>;
  /**
   * El orden de una base se fija al importarla (ADR 0099, decisión 7). Si el
   * editor tiene hoy otro orden en estas variables, la base conserva el suyo.
   */
  editor_distinto: string[];
};

/**
 * ADR 0099. Una base SurveyMonkey que junta varias encuestas empareja cada
 * fuente con la base pregunta por pregunta (clave de Equivalencias). Por cada
 * fuente distinta de la principal: cuánto calzó, si llegó en otro orden y qué
 * quedó sin par. No entra en `ready`. `null` cuando la base no junta encuestas.
 */
export type CargaReviewPreguntaSinPar = {
  variable: string;
  etiqueta: string;
};

export type CargaReviewFuente = {
  survey_id: string;
  titulo: string;
  n_emparejadas: number;
  n_preguntas_base: number;
  reordenada: boolean;
  instrumento_distinto: boolean;
  /** Preguntas de la fuente que no existen en la base: no entraron. */
  sin_par_fuente: CargaReviewPreguntaSinPar[];
  /** Preguntas de la base sin par en la fuente: vacías para sus filas. */
  sin_par_base: CargaReviewPreguntaSinPar[];
  /** Respuestas con una opción que no existe en la lista: quedaron vacías. */
  n_opciones_sin_par: number;
  /** Otro instrumento: sus respuestas no entraron a la base (ADR 0099). */
  excluida: boolean;
  n_filas_excluidas: number;
  /** Respuestas de la fuente que entraron a la base. `null` si el payload no lo trae. */
  n_filas_incorporadas: number | null;
  /** Preguntas con la misma clave repetida distinto: no se emparejan. */
  ambiguas: CargaReviewPreguntaSinPar[];
  /** La fuente no tiene una pregunta de consentimiento que calce con la base. */
  consentimiento_sin_par: boolean;
  n_excluidas_consentimiento: number;
};

/** Opciones de la encuesta principal que no estaban en su lista: quedaron vacías. */
export type CargaReviewOpcionesPrincipal = {
  opciones_sin_par: Array<{ variable: string; n: number }>;
  n_opciones_sin_par: number;
};

export type CargaReviewFuentes = {
  fuentes: CargaReviewFuente[];
  /** Puede venir sin fuentes: una base de una sola encuesta también lo declara. */
  principal: CargaReviewOpcionesPrincipal | null;
};

export type CargaReviewPayload = {
  ok: true;
  base_nombre: string | null;
  compatibility: CargaReviewCompatibility;
  choice_mapping: CargaReviewChoiceMapping;
  /** Reconciliación legada: la lee el diálogo de variables extra; Revisión ya no la cuenta. */
  reconciliation: CargaReviewReconciliation;
  /**
   * Columnas fuera del formulario por su declaración (ADR 0106), lo mismo que
   * Carga › Variables. `null` si el motor no pudo leerlas.
   */
  propias: CargaReviewPropias | null;
  procedencia: CargaReviewProcedencia | null;
  orden_editor: CargaReviewOrdenEditor | null;
  fuentes: CargaReviewFuentes | null;
  /** Columnas de opción múltiple que no se pudieron leer; `null` si no hay. */
  opciones_sin_leer: CargaReviewOpcionesSinLeer | null;
  /** Códigos que la lista de su pregunta no tiene; `null` si el motor no pudo leer el instrumento. */
  codigos_fuera: CargaReviewCodigosFuera | null;
  ready: boolean;
};

function normalizeCargaReviewProcedencia(raw: unknown): CargaReviewProcedencia | null {
  const r = reconRecord(raw);
  // El backend omite el bloque cuando no hay nada que avisar; un objeto sin
  // conteo tampoco dice nada y se trata igual que ausente.
  const afectados = reconNumber(r.n_casos_afectados);
  if (!afectados) return null;
  return {
    columna: typeof r.columna === "string" ? r.columna : "",
    n_versiones: reconNumber(r.n_versiones),
    n_casos_afectados: afectados,
    n_casos: reconNumber(r.n_casos),
    version_vigente: typeof r.version_vigente === "string" ? r.version_vigente : "",
    mensaje: typeof r.mensaje === "string" ? r.mensaje : "",
  };
}

function normalizeCargaReviewOrdenEditor(raw: unknown): CargaReviewOrdenEditor | null {
  const r = reconRecord(raw);
  const adoptadas = reviewStrings(r.adoptadas);
  const omitidas = normalizeShareArray<unknown>(r.omitidas)
    .map((entry) => reconRecord(entry))
    .filter((entry) => typeof entry.variable === "string" && entry.variable.trim().length > 0)
    .map((entry) => ({
      variable: String(reviewScalar(entry.variable)).trim(),
      motivo: String(reviewScalar(entry.motivo) ?? ""),
    }));
  const editorDistinto = reviewStrings(r.editor_distinto);
  if (!adoptadas.length && !omitidas.length && !editorDistinto.length) return null;
  return { adoptadas, omitidas, editor_distinto: editorDistinto };
}

// R puede entregar un escalar como vector de largo uno.
function reviewScalar(value: unknown): unknown {
  return Array.isArray(value) && value.length === 1 ? value[0] : value;
}

function reviewText(value: unknown): string {
  const scalar = reviewScalar(value);
  return typeof scalar === "string" ? scalar.trim() : "";
}

// Acepta filas (`[{variable, etiqueta}]`) o columnas (`{variable: [], etiqueta: []}`),
// las dos formas en que un data.frame de R llega serializado.
function normalizeCargaReviewSinPar(raw: unknown): CargaReviewPreguntaSinPar[] {
  const filas = Array.isArray(raw)
    ? raw
    : (() => {
        const columnas = reconRecord(raw);
        const variables = normalizeShareArray<unknown>(columnas.variable);
        const etiquetas = normalizeShareArray<unknown>(columnas.etiqueta);
        return variables.map((variable, index) => ({ variable, etiqueta: etiquetas[index] }));
      })();
  return filas
    .map((entry) => reconRecord(entry))
    .map((entry) => ({ variable: reviewText(entry.variable), etiqueta: reviewText(entry.etiqueta) }))
    .filter((entry) => entry.variable.length > 0 || entry.etiqueta.length > 0);
}

export function normalizeCargaReviewFuentes(raw: unknown): CargaReviewFuentes | null {
  const r = reconRecord(raw);
  const fuentes = normalizeShareArray<unknown>(r.fuentes)
    .map((entry) => reconRecord(entry))
    .filter((entry) => Object.keys(entry).length > 0)
    .map((entry): CargaReviewFuente => {
      const sinParFuente = normalizeCargaReviewSinPar(entry.sin_par_fuente);
      const sinParBase = normalizeCargaReviewSinPar(entry.sin_par_base);
      return {
        survey_id: reviewText(entry.survey_id),
        titulo: reviewText(entry.titulo),
        n_emparejadas: Math.max(0, reconNumber(reviewScalar(entry.n_emparejadas))),
        n_preguntas_base: Math.max(0, reconNumber(reviewScalar(entry.n_preguntas_base))),
        reordenada: reviewBoolean(reviewScalar(entry.reordenada)),
        instrumento_distinto: reviewBoolean(reviewScalar(entry.instrumento_distinto)),
        sin_par_fuente: sinParFuente,
        sin_par_base: sinParBase,
        n_opciones_sin_par: Math.max(0, reconNumber(reviewScalar(entry.n_opciones_sin_par))),
        excluida: reviewBoolean(reviewScalar(entry.excluida)),
        n_filas_excluidas: Math.max(0, reconNumber(reviewScalar(entry.n_filas_excluidas))),
        // Ausente no es cero: sin el dato no se puede decir que no tenga respuestas.
        n_filas_incorporadas: reviewScalar(entry.n_filas_incorporadas) == null
          ? null
          : Math.max(0, reconNumber(reviewScalar(entry.n_filas_incorporadas))),
        ambiguas: normalizeCargaReviewSinPar(entry.ambiguas),
        consentimiento_sin_par: reviewBoolean(reviewScalar(entry.consentimiento_sin_par)),
        n_excluidas_consentimiento: Math.max(0, reconNumber(reviewScalar(entry.n_excluidas_consentimiento))),
      };
    });
  const principal = normalizeCargaReviewOpcionesPrincipal(r.principal);
  if (!fuentes.length && !principal) return null;
  return { fuentes, principal };
}

function normalizeCargaReviewOpcionesPrincipal(raw: unknown): CargaReviewOpcionesPrincipal | null {
  const r = reconRecord(raw);
  const opciones = normalizeShareArray<unknown>(r.opciones_sin_par)
    .map((entry) => reconRecord(entry))
    .map((entry) => ({
      variable: reviewText(entry.variable),
      n: Math.max(0, reconNumber(reviewScalar(entry.n))),
    }))
    .filter((entry) => entry.variable && entry.n > 0);
  const total = Math.max(0, reconNumber(reviewScalar(r.n_opciones_sin_par)))
    || opciones.reduce((acc, entry) => acc + entry.n, 0);
  if (!total) return null;
  return { opciones_sin_par: opciones, n_opciones_sin_par: total };
}

function reviewBoolean(value: unknown): boolean {
  if (value === true || value === 1 || value === "1" || value === "true") return true;
  return false;
}

function reviewStrings(value: unknown): string[] {
  return normalizeShareArray<unknown>(typeof value === "string" ? [value] : value)
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function normalizeCargaReviewChoiceMaps(value: unknown): ChoiceCodeMap[] {
  return normalizeShareArray<unknown>(value)
    .map((entry) => reconRecord(entry))
    .filter((entry) => typeof entry.variable === "string" && entry.variable.trim().length > 0)
    .map((entry): ChoiceCodeMap => ({
      variable: String(entry.variable).trim(),
      label: typeof entry.label === "string" ? entry.label : "",
      type: typeof entry.type === "string" ? entry.type : "",
      list_name: typeof entry.list_name === "string" ? entry.list_name : "",
      status: typeof entry.status === "string" ? entry.status : "unknown",
      high_confidence: reviewBoolean(entry.high_confidence),
      requires_confirmation: reviewBoolean(entry.requires_confirmation),
      mappings: normalizeShareArray<unknown>(entry.mappings)
        .map((mapping) => reconRecord(mapping))
        .filter((mapping) => typeof mapping.source_code === "string")
        .map((mapping) => ({
          source_code: String(mapping.source_code),
          source_column: typeof mapping.source_column === "string" ? mapping.source_column : "",
          source_label: typeof mapping.source_label === "string" ? mapping.source_label : "",
          xls_code: typeof mapping.xls_code === "string" ? mapping.xls_code : "",
          xls_label: typeof mapping.xls_label === "string" ? mapping.xls_label : "",
          match: typeof mapping.match === "string" ? mapping.match : "",
        })),
    }));
}

function normalizeCargaReviewPayload(raw: unknown): CargaReviewPayload {
  const root = reconRecord(raw);
  const rawCompatibility = reconRecord(root.compatibility);
  const rawChoiceMapping = reconRecord(root.choice_mapping);
  const rawReconciliation = reconRecord(root.reconciliation);
  const extra = normalizeShareArray<unknown>(rawReconciliation.extra)
    .map((entry) => reconRecord(entry))
    .filter((entry) => typeof entry.name === "string" && entry.name.trim().length > 0)
    .map((entry): CargaReviewReconciliationExtra => {
      const decision = typeof entry.decision === "string" ? entry.decision : "";
      return {
        name: String(entry.name).trim(),
        fill_pct: reconNumber(entry.fill_pct),
        n_fill: reconNumber(entry.n_fill),
        kind: entry.kind === "vacia" ? "vacia" : "con_datos",
        incluida: reviewBoolean(entry.incluida) || decision === "include",
        decision,
        personal: normalizeDatoPersonal(entry.personal),
      };
    });
  const missingColumns = reviewStrings(rawCompatibility.missing_columns);
  const extraColumns = reviewStrings(rawCompatibility.extra_columns);
  const choiceMappingStatus = typeof rawChoiceMapping.status === "string"
    ? rawChoiceMapping.status
    : "unknown";
  const choiceMaps = normalizeCargaReviewChoiceMaps(rawChoiceMapping.maps);
  const choiceIsConfirmed = choiceMappingStatus === "confirmed";
  const choiceRequiresConfirmation = !choiceIsConfirmed && (
    reviewBoolean(rawChoiceMapping.requires_confirmation)
    || choiceMaps.some((map) => map.requires_confirmation)
  );

  const compatibility: CargaReviewCompatibility = {
    applied: reviewBoolean(rawCompatibility.applied),
    ok: reviewBoolean(rawCompatibility.ok),
    status: typeof rawCompatibility.status === "string" ? rawCompatibility.status : "unknown",
    missing_columns: missingColumns,
    extra_columns: extraColumns,
    matched_columns: reconNumber(rawCompatibility.matched_columns),
    expected_columns: reconNumber(rawCompatibility.expected_columns),
    n_missing: reconNumber(rawCompatibility.n_missing, missingColumns.length),
    n_extra: reconNumber(rawCompatibility.n_extra, extraColumns.length),
    message: typeof rawCompatibility.message === "string" ? rawCompatibility.message : "",
  };
  const choiceMapping: CargaReviewChoiceMapping = {
    status: choiceMappingStatus,
    pending: reviewBoolean(rawChoiceMapping.pending)
      || choiceMappingStatus === "pending"
      || choiceMappingStatus === "requires_confirmation"
      || choiceRequiresConfirmation,
    applied: reviewBoolean(rawChoiceMapping.applied),
    requires_confirmation: choiceRequiresConfirmation,
    n_questions: reconNumber(rawChoiceMapping.n_questions, choiceMaps.length),
    maps: choiceMaps,
  };
  const reconciliation: CargaReviewReconciliation = {
    extra,
    n_extra: reconNumber(rawReconciliation.n_extra, extra.length),
    n_incluidas: reconNumber(
      rawReconciliation.n_incluidas,
      extra.filter((entry) => entry.incluida).length,
    ),
    n_excluidas: reconNumber(
      rawReconciliation.n_excluidas,
      extra.filter((entry) => entry.decision === "exclude").length,
    ),
    n_pendientes: reconNumber(
      rawReconciliation.n_pendientes,
      extra.filter((entry) => entry.decision === "pending").length,
    ),
    reviewed: reviewBoolean(rawReconciliation.reviewed),
  };
  const incompatible = !compatibility.ok
    || compatibility.status === "incompatible"
    || compatibility.n_missing > 0;

  return {
    ok: true,
    base_nombre: typeof root.base_nombre === "string" && root.base_nombre.trim()
      ? root.base_nombre.trim()
      : null,
    compatibility,
    choice_mapping: choiceMapping,
    reconciliation,
    propias: normalizeCargaReviewPropias(root.propias),
    procedencia: normalizeCargaReviewProcedencia(root.procedencia),
    orden_editor: normalizeCargaReviewOrdenEditor(root.orden_editor),
    fuentes: normalizeCargaReviewFuentes(root.fuentes),
    opciones_sin_leer: normalizeCargaReviewOpcionesSinLeer(root.opciones_sin_leer),
    codigos_fuera: normalizeCargaReviewCodigosFuera(root.codigos_fuera),
    // Las columnas fuera del formulario no impiden seguir (decisión de Gonzalo del 2026-12-08).
    ready: reviewBoolean(root.ready)
      && !incompatible
      && !choiceMapping.pending,
  };
}

export async function apiCargaReview(
  baseNombre?: string | null,
): Promise<CargaReviewPayload> {
  const normalizedBase = baseNombre?.trim();
  const qs = normalizedBase
    ? `?${new URLSearchParams({ base_nombre: normalizedBase }).toString()}`
    : "";
  const raw = await handle<unknown>(
    await apiFetch(`/api/carga/review${qs}`, { headers: headers() }),
  );
  return normalizeCargaReviewPayload(raw);
}

export async function apiCargaReviewReconciliation(
  baseNombre: string | null,
  incluidas: string[],
): Promise<CargaReviewPayload> {
  const normalizedBase = baseNombre?.trim() || null;
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/review/reconciliation", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ base_nombre: normalizedBase, incluidas }),
    }),
  );
  return normalizeCargaReviewPayload(raw);
}

export type CargaReviewSummaryItem = {
  base_nombre: string;
  ready: boolean;
  blockers: string[];
};

export type CargaReviewSummaryPayload = {
  bases: CargaReviewSummaryItem[];
  n_bases: number;
  n_ready: number;
  n_blocked: number;
  all_ready: boolean;
};

function normalizeCargaReviewSummary(raw: unknown): CargaReviewSummaryPayload {
  const root = reconRecord(raw);
  const bases = normalizeShareArray<unknown>(root.bases)
    .map((entry) => reconRecord(entry))
    .filter((entry) => typeof entry.base_nombre === "string" && entry.base_nombre.trim().length > 0)
    .map((entry): CargaReviewSummaryItem => {
      const blockers = reviewStrings(entry.blockers);
      return {
        base_nombre: String(entry.base_nombre).trim(),
        ready: reviewBoolean(entry.ready) && blockers.length === 0,
        blockers,
      };
    });
  const nBases = reconNumber(root.n_bases, bases.length);
  const nReady = reconNumber(root.n_ready, bases.filter((base) => base.ready).length);
  const nBlocked = reconNumber(root.n_blocked, bases.filter((base) => !base.ready).length);
  const actualReady = bases.filter((base) => base.ready).length;
  const actualBlocked = bases.length - actualReady;
  const countsCoherent = nBases === bases.length
    && nReady === actualReady
    && nBlocked === actualBlocked
    && nReady + nBlocked === nBases;

  return {
    bases,
    n_bases: nBases,
    n_ready: nReady,
    n_blocked: nBlocked,
    all_ready: reviewBoolean(root.all_ready)
      && nBases > 0
      && countsCoherent
      && bases.every((base) => base.ready),
  };
}

export async function apiCargaReviewSummary(): Promise<CargaReviewSummaryPayload> {
  const raw = await handle<unknown>(
    await apiFetch("/api/carga/review/summary", { headers: headers() }),
  );
  return normalizeCargaReviewSummary(raw);
}

// ── Reconciliación de variables data ↔ XLSForm ──────────────────────────────
// Cuando la data (upload manual o handoff de Monitoreo) trae variables que ya
// no existen en el XLSForm actual (típicamente de versiones viejas del
// formulario), el backend expone el diff aquí. La decisión de cuáles conservar
// persiste por base; por defecto todas las extra quedan excluidas de la BBDD.
export type ReconciliacionExtraKind = "con_datos" | "vacia";

export type ReconciliacionExtra = {
  name: string;
  fill_pct: number;
  n_fill: number;
  kind: ReconciliacionExtraKind;
  incluida: boolean;
  /**
   * Decisión guardada de esta columna, cuando la fuente la publica por columna
   * (revisión de Carga). Sin ella solo se sabe si la columna está incluida.
   */
  decision?: "include" | "exclude" | "pending";
  /** Dato potencialmente personal: viene sin marcar por defecto. */
  personal?: DatoPersonal;
};

export type ReconciliacionInfo = {
  ok: true;
  extra: ReconciliacionExtra[];
  n_extra: number;
  n_incluidas: number;
};

function reconRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function reconNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// Normalizador defensivo: el payload viene de R (fill_pct/n_fill pueden llegar
// como NA/null) y las decisiones alimentan la BBDD, así que blindamos tipos.
function normalizeReconciliacionInfo(raw: unknown): ReconciliacionInfo {
  const root = reconRecord(raw);
  const extra = normalizeShareArray<unknown>(root.extra).map((entry): ReconciliacionExtra => {
    const row = reconRecord(entry);
    return {
      name: String(row.name ?? ""),
      fill_pct: reconNumber(row.fill_pct),
      n_fill: reconNumber(row.n_fill),
      kind: row.kind === "vacia" ? "vacia" : "con_datos",
      incluida: Boolean(row.incluida),
      personal: normalizeDatoPersonal(row.personal),
    };
  });
  return {
    ok: true,
    extra,
    n_extra: reconNumber(root.n_extra, extra.length),
    n_incluidas: reconNumber(root.n_incluidas, extra.filter((e) => e.incluida).length),
  };
}

export async function apiAnaliticaReconciliacionGet(): Promise<ReconciliacionInfo> {
  const raw = await handle<unknown>(
    await apiFetch("/api/analitica/reconciliacion", { headers: headers() }),
  );
  return normalizeReconciliacionInfo(raw);
}

export async function apiAnaliticaReconciliacionSet(
  incluidas: string[],
): Promise<ReconciliacionInfo> {
  const raw = await handle<unknown>(
    await apiFetch("/api/analitica/reconciliacion", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ incluidas }),
    }),
  );
  return normalizeReconciliacionInfo(raw);
}

export async function apiCargaConfirmChoiceMapping(baseNombre?: string | null) {
  const normalizedBase = baseNombre?.trim() || null;
  return handle<{
    ok: true;
    confirmed: boolean;
    n_questions?: number;
    confirmed_at?: string;
    message?: string;
  }>(
    await apiFetch("/api/carga/choice-mapping/confirm", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ base_nombre: normalizedBase }),
    }),
  );
}

export type NormalizedExportFormat = "xlsx" | "csv" | "sav";

export async function apiCargaExportNormalized(
  format: NormalizedExportFormat = "xlsx",
  baseNombre?: string | null,
) {
  const qs = new URLSearchParams({ format });
  if (baseNombre) qs.set("base_nombre", baseNombre);
  return handle<{
    ok: true;
    file_id: string;
    size: number;
    original_name: string;
    format: string;
  }>(
    await apiFetch(`/api/carga/data/normalized-export?${qs.toString()}`, {
      headers: headers(),
    }),
  );
}

export type ProcessingSheetMode = "codigos" | "etiquetas";
export type ProcessingSheetTypeKind = "integer" | "sm" | "so" | "text" | "other";

export type ProcessingSheetCategory = { code: string; label: string; count: number };

export type ProcessingSheetColumn = {
  key: string;
  label: string;
  type: string;
  type_base: string;
  type_kind: ProcessingSheetTypeKind;
  source_type_base?: string | null;
  source_type_kind?: ProcessingSheetTypeKind | "" | null;
  coded: boolean;
  is_recoded?: boolean;
  raw_parent?: string | null;
  dummy_parent?: string | null;
  dummy_code?: string | null;
  categories?: ProcessingSheetCategory[] | null;
  value_min?: number | null;
  value_max?: number | null;
};

// Filtro por columna: string (substring, retrocompat) u objeto estructurado.
export type ProcessingSheetColumnFilter =
  | string
  | { op: "in"; values: string[] }
  | { op: "range"; min?: number | null; max?: number | null }
  | { op: "contains"; value: string };

export type ProcessingSheetPayload = {
  ok: true;
  source: "carga" | "analitica" | string;
  modo: ProcessingSheetMode;
  columns: ProcessingSheetColumn[];
  rows: Record<string, string>[];
  total: number;
  page: number;
  page_size: number;
  n_columns: number;
  coded: boolean;
};

export type ProcessingSheetRequest = {
  modo?: ProcessingSheetMode;
  page?: number;
  page_size?: number;
  pageSize?: number;
  search?: string;
  column_filters?: Record<string, ProcessingSheetColumnFilter>;
  columnFilters?: Record<string, ProcessingSheetColumnFilter>;
  sort?: { col: string; desc: boolean } | null;
  base_nombre?: string | null;
  baseNombre?: string | null;
};

export async function apiCargaBaseSheet(opts: ProcessingSheetRequest = {}) {
  return handle<ProcessingSheetPayload>(
    await apiFetch("/api/carga/base-sheet", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(opts),
    }),
  );
}

// Limpia el XLSForm cargado + todos los artefactos derivados
// (rp_inst, rp_data, validación, estudio). Deja la sesión viva pero
// vacía de insumos — el usuario puede cargar otro XLSForm.
export async function apiQuitarInstrumento() {
  return handle<{ ok: true }>(
    await apiFetch("/api/carga/instrumento", {
      method: "DELETE",
      headers: headers(),
    })
  );
}

// Limpia solo la base de datos cargada. El XLSForm se mantiene — es
// el caso común "probé con esta data, ahora quiero otra usando el
// mismo formulario". También resetea rp_data + validación.
export async function apiQuitarData() {
  return handle<{ ok: true }>(
    await apiFetch("/api/carga/data", {
      method: "DELETE",
      headers: headers(),
    })
  );
}

export type DemoMeta = {
  name: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  etiqueta_estudio: string;
  n_bases: number;  // 1 para demos single-base, >1 para multi-base (v0.2+)
};

export async function apiListDemos() {
  return handle<{ demos: DemoMeta[] }>(
    await apiFetch("/api/system/demos", { headers: headers() }),
  );
}

export async function apiLoadDemo(name?: string) {
  const url = name
    ? `/api/system/demo?name=${encodeURIComponent(name)}`
    : "/api/system/demo";
  return handle<{
    ok: true;
    session_id: string;
    demo_name: string;
    demo_titulo: string;
    n_bases: number;  // v0.2+: cuántas bases cargó (1 para single-base demos)
    bases: { nombre: string; n_filas: number; n_columnas: number }[];
    // Legacy (primera base, para back-compat con UI v0.1):
    resumen_instrumento: {
      n_preguntas: number;
      n_calculos?: number;
      n_notas?: number;
      n_filas_survey?: number;
      n_secciones: number;
      secciones: string[];
      n_listas_opciones: number;
    };
    n_filas: number;
    n_columnas: number;
  }>(await apiFetch(url, { method: "POST", headers: headers() }));
}

export async function apiShutdown() {
  return handle<{ ok: boolean; message: string }>(
    await apiFetch("/api/system/shutdown", { method: "POST", headers: headers() })
  );
}
