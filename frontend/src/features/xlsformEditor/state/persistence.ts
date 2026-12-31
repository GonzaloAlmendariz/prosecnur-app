// =============================================================================
// state/persistence.ts — autosave del workbook a localStorage (por proyecto)
// =============================================================================
// El editor del XLSForm puede tener docenas de cambios sin exportar. Si el
// usuario cierra la pestaña accidentalmente o la app crashea, perdemos todo.
//
// Este módulo persiste el workbook en localStorage cada N segundos
// (default 2s) después de la última edición. Al volver a montar el módulo,
// el componente principal puede leer el snapshot y ofrecer al usuario
// "Continuar editando" vs "Empezar de cero".
//
// Persistencia POR PROYECTO: las claves incluyen la cola del path del
// `.pulso` activo más un hash FNV-1a del path completo (ver `scopeKey`), así cada proyecto tiene su propio snapshot y abrir
// otro proyecto no muestra el formulario en curso del anterior. Cuando
// no hay proyecto activo se usa la clave `no-project` (un solo bucket
// para el flujo "modo navegador" sin .pulso).
//
// Por qué localStorage:
//   - El constructor es trabajo en curso, no un estado efímero.
//   - Debe sobrevivir salir de la app y volver a entrar.
//   - El usuario puede descartarlo explícitamente desde el home.
// =============================================================================

import { ESPERA_DE_GUARDADO_MS, type AvanceDeGuardado } from "../../../lib/guardadoDeModulos";
import {
  PAPER_COLUMNS,
} from "../types";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";
import { getSession } from "../../../api/core";
import { otrasHojas } from "../../../api/multiIntegrado";
import {
  apiXlsformEditorStateClear,
  apiXlsformEditorStateSave,
  apiXlsformEditorStateLoad,
  apiXlsformFormSave,
  normalizeXlsformFormSource,
  type Hallazgo,
  type XlsformFormSource,
} from "../../../api/client";

const STORAGE_PREFIX = "pulso.xlsformEditor.workbook.v2";
const META_PREFIX = "pulso.xlsformEditor.meta.v2";
const LIBRARY_PREFIX = "pulso.xlsformEditor.library.v1";

/** Tope de formularios por proyecto. La UI deshabilita las vías de creación al
 *  alcanzarlo y el backend rechaza el intento nº 7 con `E_FORM_LIMIT`. Vive
 *  aquí, junto a la lógica de la biblioteca, para que hub y conmutador
 *  compartan una única fuente de verdad. */
export const MAX_FORMS = 6;

/** v1 keys (sin scope de proyecto) — solo se leen como migración. */
const LEGACY_V1_STORAGE = "pulso.xlsformEditor.workbook.v1";
const LEGACY_V1_META = "pulso.xlsformEditor.meta.v1";

/** Identifica el bucket de persistencia. Pasar el path del `.pulso` activo
 *  o null si no hay proyecto. */
export type ProjectScope = string | null;

const NO_PROJECT_SCOPE = "no-project";

/** Largo de la cola legible del path dentro de la clave. */
const SCOPE_TAIL_CHARS = 40;

/** Tope con el que la clave vieja truncaba el slug (conservaba el PREFIJO). */
const LEGACY_SCOPE_MAX_CHARS = 80;

function sanitizeScope(scope: string): string {
  return scope.replace(/[^a-zA-Z0-9]+/g, "_");
}

/** FNV-1a de 32 bits sobre las unidades UTF-16 del texto, en hex de 8 chars.
 *  Estable entre sesiones y plataformas, sin dependencias. No es criptográfico:
 *  solo discrimina paths distintos. */
export function fnv1a32Hex(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Sufijo de las claves de localStorage para el path del `.pulso` activo.
 *
 *  Antes se usaba el slug sanitizado cortado con `.slice(0, 80)`, es decir, el
 *  PREFIJO del path. Dos proyectos cuya ruta compartía los primeros 80 chars
 *  sanitizados (dos copias `outputs/reference-runs/acrconta-<fecha>/acrconta.pulso`,
 *  o dos versiones del mismo estudio en la misma carpeta) compartían la clave y
 *  los formularios autoguardados de uno aparecían en el otro como tarjetas
 *  fantasma: sin existir en el backend, se quedaban en «Consultando revisión…»,
 *  su menú no respondía y la biblioteca mostraba 7 tarjetas con tope 6
 *  (incidente 2026-10-14).
 *
 *  Ahora la clave es la cola legible del path (lo que distingue a ojo: carpeta
 *  y nombre del archivo) + `_` + FNV-1a del path COMPLETO, así discrimina la
 *  ruta entera aunque la cola coincida. */
export function scopeKey(scope: ProjectScope): string {
  if (!scope || scope.trim() === "") return NO_PROJECT_SCOPE;
  const tail = sanitizeScope(scope).slice(-SCOPE_TAIL_CHARS).replace(/^_+/, "") || "project";
  return `${tail}_${fnv1a32Hex(scope)}`;
}

/** Sufijo con el formato viejo (prefijo de 80 chars), SOLO si era único: el
 *  slug sanitizado completo cabía sin truncarse. Si estaba truncado pudo ser
 *  compartido por varios proyectos y no hay forma de saber de cuál era: se
 *  devuelve null y no se migra —el backend (`s$xlsform_forms` dentro del
 *  `.pulso`) es la fuente de verdad y localStorage solo caché de autosave—.
 *  `no-project` no cambia de formato y tampoco necesita migración. */
export function legacyScopeKey(scope: ProjectScope): string | null {
  if (!scope || scope.trim() === "") return null;
  const slug = sanitizeScope(scope);
  if (!slug || slug.length >= LEGACY_SCOPE_MAX_CHARS) return null;
  return slug;
}

/** Clave `<prefix>.<scope>[.<tail>]` en el formato vigente. */
function scopedKey(prefix: string, scope: ProjectScope, tail?: string): string {
  return `${prefix}.${scopeKey(scope)}${tail ? `.${tail}` : ""}`;
}

/** Misma clave en el formato viejo, o null si no es migrable. */
function legacyScopedKey(prefix: string, scope: ProjectScope, tail?: string): string | null {
  const legacy = legacyScopeKey(scope);
  return legacy == null ? null : `${prefix}.${legacy}${tail ? `.${tail}` : ""}`;
}

/** Lee una clave por proyecto. Si la vigente no existe pero sí la vieja (y era
 *  única), la copia a la vigente y la devuelve. La vieja se conserva: solo la
 *  retiran los borrados explícitos (`removeScopedItem`), para que un formulario
 *  borrado no resucite desde ella. */
function getScopedItem(prefix: string, scope: ProjectScope, tail?: string): string | null {
  const key = scopedKey(prefix, scope, tail);
  const current = localStorage.getItem(key);
  if (current != null) return current;
  const legacyKey = legacyScopedKey(prefix, scope, tail);
  if (legacyKey == null) return null;
  const legacy = localStorage.getItem(legacyKey);
  if (legacy == null) return null;
  try {
    localStorage.setItem(key, legacy);
  } catch {
    // Quota: igual devolvemos el valor; la próxima lectura reintenta.
  }
  return legacy;
}

/** Borra la clave vigente y, si era única, su par en formato viejo. Una clave
 *  vieja truncada (posiblemente ajena) nunca se toca. */
function removeScopedItem(prefix: string, scope: ProjectScope, tail?: string): void {
  localStorage.removeItem(scopedKey(prefix, scope, tail));
  const legacyKey = legacyScopedKey(prefix, scope, tail);
  if (legacyKey != null) localStorage.removeItem(legacyKey);
}

function workbookKey(scope: ProjectScope): string {
  return scopedKey(STORAGE_PREFIX, scope);
}

function metaKey(scope: ProjectScope): string {
  return scopedKey(META_PREFIX, scope);
}

/** Sanitiza un formId a un sufijo seguro para localStorage. Los uuid de
 *  `crypto.randomUUID()` ya son seguros; esto solo blinda ids ad-hoc. */
function formKeyPart(formId: string): string {
  return formId.replace(/[^a-zA-Z0-9-]+/g, "_").slice(0, 64) || "form";
}

/** Clave del workbook por-formulario: `...workbook.v2.<scope>.<formId>`. */
function formWorkbookKey(scope: ProjectScope, formId: string): string {
  return scopedKey(STORAGE_PREFIX, scope, formKeyPart(formId));
}

/** Clave de la metadata por-formulario: `...meta.v2.<scope>.<formId>`. */
function formMetaKey(scope: ProjectScope, formId: string): string {
  return scopedKey(META_PREFIX, scope, formKeyPart(formId));
}

/** Clave del índice de la biblioteca: `...library.v1.<scope>`. */
function libraryKey(scope: ProjectScope): string {
  return scopedKey(LIBRARY_PREFIX, scope);
}

// -----------------------------------------------------------------------------
// Índice de la biblioteca multi-formulario
// -----------------------------------------------------------------------------
// Un proyecto aloja varios formularios. El índice es ligero (sin workbooks):
// cada workbook vive en su propia clave `...workbook.v2.<scope>.<formId>`.
// El shape persistido en `...library.v1.<scope>` es:
//
//   { "activeFormId": string | null,
//     "forms": [ { id, name, savedAt, source } ] }
//
// `activeFormId` es campo hermano del array `forms` (no se guarda repetido por
// entrada). Cada entrada de `forms` es solo metadata para pintar el hub y el
// conmutador del toolbar sin cargar los workbooks.

/** Origen de un formulario (import xlsform / surveymonkey / blank…). */
export type FormSource = XlsformFormSource | null;

export type FormPersistenceMeta = {
  /** Campos legacy; siguen leyéndose y escribiéndose para snapshots antiguos. */
  sourceName: string | null;
  sourceKind: string | null;
  /** Procedencia rica ya saneada. Si existe, prevalece sobre los campos legacy. */
  source?: FormSource;
  hallazgos?: Hallazgo[];
};

/** Entrada ligera del índice de la biblioteca (sin workbook). */
export type LibraryEntry = {
  id: string;
  name: string;
  savedAt: number;
  source: FormSource;
  /** Conteos calculados por el backend (para tarjetas del hub cuyo workbook aún
   * no está en localStorage). Opcionales: índices locales viejos no los traen. */
  nQuestions?: number;
  nSections?: number;
};

/** Índice completo persistido para un scope. */
export type LibraryIndex = {
  activeFormId: string | null;
  forms: LibraryEntry[];
};

function emptyIndex(): LibraryIndex {
  return { activeFormId: null, forms: [] };
}

function normalizeSource(value: unknown): FormSource {
  return normalizeXlsformFormSource(value);
}

function sourceFromMeta(meta: FormPersistenceMeta): FormSource {
  const source: Record<string, unknown> = isPlainRecord(meta.source) ? meta.source : {};
  return normalizeSource({
    ...source,
    kind: nullableString(source.kind) ?? nullableString(meta.sourceKind),
    original_name: nullableString(source.original_name) ?? nullableString(meta.sourceName),
  });
}

function normalizeEntry(value: unknown): LibraryEntry | null {
  if (!isPlainRecord(value)) return null;
  const id = typeof value.id === "string" && value.id.trim() ? value.id : null;
  if (!id) return null;
  return {
    id,
    name: typeof value.name === "string" && value.name.trim() ? value.name : "Formulario",
    savedAt: savedAtOrNow(value.savedAt),
    source: normalizeSource(value.source),
    nQuestions: typeof value.nQuestions === "number" ? value.nQuestions : undefined,
    nSections: typeof value.nSections === "number" ? value.nSections : undefined,
  };
}

function readIndex(scope: ProjectScope): LibraryIndex {
  try {
    const raw = getScopedItem(LIBRARY_PREFIX, scope);
    if (!raw) return emptyIndex();
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainRecord(parsed)) return emptyIndex();
    const forms = arrayOrEmpty(parsed.forms)
      .map(normalizeEntry)
      .filter((entry): entry is LibraryEntry => entry != null);
    const activeFormId =
      typeof parsed.activeFormId === "string" && forms.some((f) => f.id === parsed.activeFormId)
        ? parsed.activeFormId
        : null;
    recordarNombres(forms);
    return { activeFormId, forms };
  } catch {
    return emptyIndex();
  }
}

// El nombre de la biblioteca de cada formulario, para que el sync al backend
// mande el nombre que el usuario ve y no lo re-derive del form_title (E11).
// Los ids son únicos entre proyectos, así que basta un mapa por id.
const nombresDeBiblioteca = new Map<string, string>();

function recordarNombres(forms: readonly LibraryEntry[]): void {
  for (const f of forms) if (f.name) nombresDeBiblioteca.set(f.id, f.name);
}

function writeIndex(scope: ProjectScope, index: LibraryIndex): void {
  recordarNombres(index.forms);
  try {
    localStorage.setItem(libraryKey(scope), JSON.stringify(index));
  } catch {
    // QuotaExceeded / SecurityError — silencioso, igual que saveSnapshot.
  }
}

/** Nombre que la app pone sola a un formulario hecho de cero o sin título: "Nuevo formulario", "Formulario 3". */
export function esNombreProvisional(nombre: string): boolean {
  return /^(Nuevo formulario|Formulario \d+)$/i.test(nombre.trim());
}

/** Deriva el nombre visible de un formulario con la cascada:
 *  `settings.form_title` → `source.original_name` sin extensión →
 *  `"Formulario <ordinal>"`. */
export function deriveFormName(
  workbook: XlsformEditorWorkbook,
  source: FormSource,
  fallbackOrdinal = 1,
): string {
  const title = readSettingValue(workbook, "form_title");
  if (title && title.trim()) return title.trim();
  const original = source?.original_name;
  if (original && original.trim()) return stripExtension(original.trim());
  return `Formulario ${fallbackOrdinal}`;
}

function readSettingValue(workbook: XlsformEditorWorkbook, column: string): string | null {
  const settings = workbook.settings;
  if (!settings) return null;
  const idx = settings.columns.indexOf(column);
  if (idx < 0) return null;
  const row = settings.rows[0];
  if (!row) return null;
  const value = row[idx];
  return typeof value === "string" && value.trim() ? value : null;
}

function stripExtension(name: string): string {
  return name.replace(/\.[^./\\]+$/, "");
}

// -----------------------------------------------------------------------------
// API multi-formulario
// -----------------------------------------------------------------------------

/** Lista las entradas ligeras de la biblioteca del scope. */
export function listForms(scope: ProjectScope): LibraryEntry[] {
  return readIndex(scope).forms;
}

/** Id del formulario activo del scope (o null). */
export function getActiveForm(scope: ProjectScope): string | null {
  return readIndex(scope).activeFormId;
}

/** Marca `formId` como activo si existe en el índice. */
export function setActiveForm(scope: ProjectScope, formId: string | null): void {
  const index = readIndex(scope);
  if (formId != null && !index.forms.some((f) => f.id === formId)) return;
  writeIndex(scope, { ...index, activeFormId: formId });
}

/** Lee el snapshot de un formulario concreto. null si no existe o corrupto. */
export function loadForm(scope: ProjectScope, formId: string): PersistedSnapshot | null {
  try {
    const wbRaw = getScopedItem(STORAGE_PREFIX, scope, formKeyPart(formId));
    if (!wbRaw) return null;
    const workbook = normalizeWorkbookSnapshot(JSON.parse(wbRaw));
    if (!workbook) return null;
    const metaRaw = getScopedItem(META_PREFIX, scope, formKeyPart(formId));
    const meta = metaRaw
      ? JSON.parse(metaRaw) as Record<string, unknown>
      : { savedAt: Date.now(), sourceName: null, sourceKind: null };
    const source = normalizeSource(meta.source ?? {
      kind: meta.sourceKind,
      original_name: meta.sourceName,
    });
    return {
      workbook,
      savedAt: savedAtOrNow(meta.savedAt),
      sourceName: source?.original_name ?? nullableString(meta.sourceName),
      sourceKind: source?.kind ?? nullableString(meta.sourceKind),
      source,
      hallazgos: Array.isArray(meta.hallazgos) ? meta.hallazgos as Hallazgo[] : undefined,
    };
  } catch {
    return null;
  }
}

/** Guarda el workbook de un formulario y actualiza (upsert) su entrada en el
 *  índice. Devuelve el timestamp, o null si falló la escritura. `fecha`
 *  conserva la de la versión que se abre: abrir no la vuelve más reciente. */
export function saveForm(
  scope: ProjectScope,
  formId: string,
  workbook: XlsformEditorWorkbook,
  meta: FormPersistenceMeta,
  fecha?: number,
): number | null {
  try {
    const savedAt = fecha ?? Date.now();
    localStorage.setItem(formWorkbookKey(scope, formId), JSON.stringify(workbook));
    const source = sourceFromMeta(meta);
    localStorage.setItem(
      formMetaKey(scope, formId),
      JSON.stringify({
        savedAt,
        sourceName: source?.original_name ?? nullableString(meta.sourceName),
        sourceKind: source?.kind ?? nullableString(meta.sourceKind),
        source,
        hallazgos: meta.hallazgos ?? [],
      }),
    );
    const index = readIndex(scope);
    const existingIdx = index.forms.findIndex((f) => f.id === formId);
    const ordinal = existingIdx >= 0 ? existingIdx + 1 : index.forms.length + 1;
    const existing = existingIdx >= 0 ? index.forms[existingIdx] : undefined;
    // El nombre de la biblioteca se deriva al crear la entrada: editar el form_title cambia el título del formulario,
    // no su nombre (E11). Salvo mientras el nombre sea el provisional de un formulario hecho de cero ("Nuevo
    // formulario"): ahí sigue al título hasta que el analista lo renombre (capacitación, 2026-12-03).
    const conservado = existing?.name && !esNombreProvisional(existing.name) ? existing.name : "";
    const entry: LibraryEntry = {
      id: formId,
      name: conservado || deriveFormName(workbook, source, ordinal),
      savedAt,
      source,
      nQuestions: existing?.nQuestions,
      nSections: existing?.nSections,
    };
    const forms = existingIdx >= 0
      ? index.forms.map((f, i) => (i === existingIdx ? entry : f))
      : [...index.forms, entry];
    writeIndex(scope, { activeFormId: index.activeFormId, forms });
    return savedAt;
  } catch {
    return null;
  }
}

/** Inserta o actualiza SOLO la entrada de índice (sin tocar el workbook). Se
 *  usa para reflejar formularios que existen en el backend pero cuyo workbook
 *  aún no se ha bajado a esta máquina. */
export function upsertLibraryEntry(scope: ProjectScope, entry: LibraryEntry): void {
  const index = readIndex(scope);
  const sanitizedEntry = { ...entry, source: normalizeSource(entry.source) };
  const existingIdx = index.forms.findIndex((f) => f.id === entry.id);
  const forms = existingIdx >= 0
    ? index.forms.map((f, i) => (i === existingIdx ? { ...f, ...sanitizedEntry } : f))
    : [...index.forms, sanitizedEntry];
  writeIndex(scope, { activeFormId: index.activeFormId, forms });
}

/**
 * Reemplaza SOLO la procedencia de un formulario (metadatos + entrada del
 * índice), sin tocar su workbook ni su `savedAt`. Lo usan las acciones que el
 * backend resuelve sobre la procedencia (p. ej. declarar la lógica hecha fuera
 * de Prosecnur): si la copia local quedara con la procedencia vieja, el próximo
 * autosave la reenviaría y revertiría el estado en el servidor.
 */
export function updateFormSource(scope: ProjectScope, formId: string, source: FormSource): void {
  const safe = normalizeSource(source);
  try {
    const metaRaw = getScopedItem(META_PREFIX, scope, formKeyPart(formId));
    if (metaRaw) {
      const meta = JSON.parse(metaRaw) as Record<string, unknown>;
      localStorage.setItem(
        formMetaKey(scope, formId),
        JSON.stringify({
          ...meta,
          sourceName: safe?.original_name ?? nullableString(meta.sourceName),
          sourceKind: safe?.kind ?? nullableString(meta.sourceKind),
          source: safe,
        }),
      );
    }
  } catch {
    // Meta corrupta o cuota llena: el índice se actualiza igual.
  }
  const index = readIndex(scope);
  if (!index.forms.some((f) => f.id === formId)) return;
  writeIndex(scope, {
    activeFormId: index.activeFormId,
    forms: index.forms.map((f) => (f.id === formId ? { ...f, source: safe } : f)),
  });
}

/** Escribe un valor en la hoja `settings` (columna, primera fila), clonando
 *  el workbook. Crea la columna y/o la fila si no existen. */
function writeSettingValue(
  workbook: XlsformEditorWorkbook,
  column: string,
  value: string,
): XlsformEditorWorkbook {
  const settings = workbook.settings;
  const columns = [...settings.columns];
  let idx = columns.indexOf(column);
  if (idx < 0) {
    columns.push(column);
    idx = columns.length - 1;
  }
  const baseRow = settings.rows[0] ? [...settings.rows[0]] : [];
  while (baseRow.length < columns.length) baseRow.push("");
  baseRow[idx] = value;
  const rows = settings.rows.length > 0
    ? settings.rows.map((row, i) => (i === 0 ? baseRow : row))
    : [baseRow];
  return { ...workbook, settings: { ...settings, columns, rows } };
}

/** Renombra un formulario: es lo único que cambia el nombre de la biblioteca.
 *  Si hay copia local del workbook también escribe `settings.form_title`. No
 *  bloqueante: sincroniza el nombre al backend en segundo plano. Devuelve el
 *  índice resultante. */
export function renameForm(
  scope: ProjectScope,
  formId: string,
  name: string,
): LibraryIndex {
  const trimmed = name.trim();
  if (!trimmed) return readIndex(scope);
  const snap = loadForm(scope, formId);
  const index = readIndex(scope);
  writeIndex(scope, { ...index, forms: index.forms.map((f) => (f.id === formId ? { ...f, name: trimmed } : f)) });
  if (snap) {
    const workbook = writeSettingValue(snap.workbook, "form_title", trimmed);
    const meta = { sourceName: snap.sourceName, sourceKind: snap.sourceKind, source: snap.source };
    saveForm(scope, formId, workbook, meta);
    // Rename opera sobre un formulario existente: nunca dispara E_FORM_LIMIT,
    // pero blindamos el promise huérfano por si el re-throw del tope aflora.
    void syncFormToBackend(formId, workbook, meta).catch(() => {});
  }
  return readIndex(scope);
}

/** Borra un formulario (workbook + meta + entrada). Si era el activo, reasigna
 *  al más reciente restante (o null si no queda ninguno). Devuelve el índice
 *  resultante. */
export function deleteForm(scope: ProjectScope, formId: string): LibraryIndex {
  try {
    removeScopedItem(STORAGE_PREFIX, scope, formKeyPart(formId));
    removeScopedItem(META_PREFIX, scope, formKeyPart(formId));
  } catch {
    // ignore
  }
  const index = readIndex(scope);
  const forms = index.forms.filter((f) => f.id !== formId);
  let activeFormId = index.activeFormId;
  if (activeFormId === formId) {
    const mostRecent = forms.slice().sort((a, b) => b.savedAt - a.savedAt)[0];
    activeFormId = mostRecent ? mostRecent.id : null;
  }
  const next = { activeFormId, forms };
  writeIndex(scope, next);
  return next;
}

/** Migra un proyecto legacy mono-formulario a la biblioteca multi-formulario.
 *  Idempotente: si ya hay índice con formularios, no hace nada. Si no hay
 *  índice pero sí un snapshot legacy (clave sin formId, vía loadSnapshot),
 *  siembra la biblioteca con un id nuevo como activo, SIN borrar la clave
 *  legacy (se retira en una versión posterior). Devuelve el índice resultante. */
export function migrateLegacySingleForm(scope: ProjectScope): LibraryIndex {
  const existing = readIndex(scope);
  if (existing.forms.length > 0) return existing;

  const legacy = loadSnapshot(scope);
  if (!legacy) return existing;

  const formId = newFormId();
  saveForm(scope, formId, legacy.workbook, {
    sourceName: legacy.sourceName,
    sourceKind: legacy.sourceKind,
    source: legacy.source,
  });
  setActiveForm(scope, formId);
  return readIndex(scope);
}

/** Genera un id de formulario. Prefiere `crypto.randomUUID()`; cae a un id
 *  pseudoaleatorio si el runtime no lo expone. */
export function newFormId(): string {
  const cryptoObj = typeof globalThis !== "undefined"
    ? (globalThis.crypto as Crypto | undefined)
    : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `form-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type PersistedSnapshot = {
  workbook: XlsformEditorWorkbook;
  savedAt: number;
  /** Nombre original del archivo que se importó (si lo hay). */
  sourceName: string | null;
  /** Tipo de origen: "xlsform" | "surveymonkey" | "blank" | null. */
  sourceKind: string | null;
  /** Procedencia completa y saneada; ausente en snapshots legacy. */
  source?: FormSource;
  /** Hallazgos del validador (si vinieron del último import). */
  hallazgos?: Hallazgo[];
};

type SurveyMonkeyLogic = NonNullable<XlsformEditorWorkbook["surveyMonkeyLogic"]>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function arrayOrEmpty<T = unknown>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

function stringArrayOrEmpty(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => (item == null ? "" : String(item))) : [];
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function savedAtOrNow(value: unknown): number {
  // Número válido y positivo → tal cual. String ISO (p.ej. el `saved_at` del
  // backend al hidratar un .pulso) → se parsea a ms. Cualquier otra cosa
  // (0, NaN, undefined, string inválido) → ahora, para no mostrar "1970".
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Date.now();
}

function cloneSurveyMonkeyLogic(logic: XlsformEditorWorkbook["surveyMonkeyLogic"] | unknown): SurveyMonkeyLogic | null {
  if (!isPlainRecord(logic)) return null;
  const advanced = arrayOrEmpty<Record<string, unknown>>(logic.advanced_rules ?? logic.rules)
    .filter(isPlainRecord)
    .map((rule) => ({ ...rule })) as SurveyMonkeyLogic["advanced_rules"];
  const visualRules = arrayOrEmpty<Record<string, unknown>>(logic.visual_rules)
    .filter(isPlainRecord)
    .map((rule) => ({
      ...rule,
      choices: arrayOrEmpty<Record<string, unknown>>(rule.choices)
        .filter(isPlainRecord)
        .map((choice) => ({
          ...choice,
          action: isPlainRecord(choice.action) ? { ...choice.action } : { kind: "none" },
        })),
    })) as SurveyMonkeyLogic["visual_rules"];
  const choiceOrderOverrides = isPlainRecord(logic.choice_order_overrides)
    ? Object.fromEntries(
        Object.entries(logic.choice_order_overrides).map(([key, labels]) => [key, stringArrayOrEmpty(labels)]),
      )
    : {};
  const choiceCodeMaps = arrayOrEmpty<Record<string, unknown>>(logic.choice_code_maps)
    .filter(isPlainRecord)
    .map((map) => ({
      ...map,
      mappings: arrayOrEmpty<Record<string, unknown>>(map.mappings)
        .filter(isPlainRecord)
        .map((item) => ({ ...item })),
    })) as SurveyMonkeyLogic["choice_code_maps"];
  return {
    rules: advanced.map((rule) => ({ ...rule })),
    advanced_rules: advanced,
    visual_rules: visualRules,
    choice_order_overrides: choiceOrderOverrides,
    choice_code_maps: choiceCodeMaps,
  };
}

export function workbookHasSurveyMonkeyLogic(workbook: XlsformEditorWorkbook | null | undefined): boolean {
  const logic = cloneSurveyMonkeyLogic(workbook?.surveyMonkeyLogic);
  if (!logic) return false;
  return (
    logic.advanced_rules.length > 0 ||
    logic.visual_rules.length > 0 ||
    Object.keys(logic.choice_order_overrides).length > 0 ||
    (logic.choice_code_maps ?? []).length > 0
  );
}

export function reconcileSnapshotWithBackend(
  local: PersistedSnapshot | null,
  remote: PersistedSnapshot | null,
): PersistedSnapshot | null {
  if (!local) return remote;
  if (!remote) return local;

  // El workbook lo decide quién guardó último. El autosave sella lo local y
  // en el mismo flush sube al backend con un `saved_at` posterior, así que en
  // el flujo normal el backend nunca es más viejo que lo local. Si lo es, es
  // porque el formulario se actualizó fuera de este navegador (API, otra
  // sesión, otra máquina) y la copia de localStorage quedó vieja: antes ganaba
  // siempre lo local y el editor abría el workbook anterior con «Sin cambios».
  // Lo local solo gana cuando es más nuevo (una edición que no llegó a subir).
  const remoteWins = remote.savedAt > local.savedAt;
  const primary = remoteWins ? remote : local;
  const secondary = remoteWins ? local : remote;

  const mergedMetadata: PersistedSnapshot = {
    ...primary,
    savedAt: Math.max(local.savedAt, remote.savedAt),
    source: remote.source ?? local.source,
    sourceName: remote.source?.original_name ?? remote.sourceName ?? local.sourceName,
    sourceKind: remote.source?.kind ?? remote.sourceKind ?? local.sourceKind,
    hallazgos: remote.hallazgos ?? local.hallazgos,
  };

  // La lógica de SurveyMonkey nunca se pierde por la copia que gana: si a la
  // ganadora le falta una pieza y la otra la tiene, se rellena desde la otra.
  const primaryLogic = cloneSurveyMonkeyLogic(primary.workbook.surveyMonkeyLogic);
  const secondaryLogic = cloneSurveyMonkeyLogic(secondary.workbook.surveyMonkeyLogic);
  if (!secondaryLogic || !workbookHasSurveyMonkeyLogic(secondary.workbook)) return mergedMetadata;

  const primaryHasLogic = workbookHasSurveyMonkeyLogic(primary.workbook);
  const mergedLogic: SurveyMonkeyLogic = primaryHasLogic && primaryLogic
    ? {
        rules: primaryLogic.advanced_rules.length ? primaryLogic.rules ?? primaryLogic.advanced_rules : secondaryLogic.rules ?? secondaryLogic.advanced_rules,
        advanced_rules: primaryLogic.advanced_rules.length ? primaryLogic.advanced_rules : secondaryLogic.advanced_rules,
        visual_rules: primaryLogic.visual_rules.length ? primaryLogic.visual_rules : secondaryLogic.visual_rules,
        choice_order_overrides: Object.keys(primaryLogic.choice_order_overrides).length
          ? primaryLogic.choice_order_overrides
          : secondaryLogic.choice_order_overrides,
        choice_code_maps: (primaryLogic.choice_code_maps ?? []).length ? primaryLogic.choice_code_maps : secondaryLogic.choice_code_maps,
      }
    : secondaryLogic;

  return {
    ...mergedMetadata,
    workbook: {
      ...primary.workbook,
      surveyMonkeyLogic: mergedLogic,
    },
  };
}

// -----------------------------------------------------------------------------
// Save / Load
// -----------------------------------------------------------------------------

/**
 * Guarda un workbook en localStorage junto con metadata, scopeado al
 * proyecto activo (o `no-project` si no hay).
 *
 * Devuelve el timestamp de guardado, o null si falla (quota exceeded, etc.).
 */
export function saveSnapshot(
  workbook: XlsformEditorWorkbook,
  meta: FormPersistenceMeta,
  scope: ProjectScope = null,
): number | null {
  try {
    const savedAt = Date.now();
    localStorage.setItem(workbookKey(scope), JSON.stringify(workbook));
    const source = sourceFromMeta(meta);
    localStorage.setItem(
      metaKey(scope),
      JSON.stringify({
        savedAt,
        sourceName: source?.original_name ?? nullableString(meta.sourceName),
        sourceKind: source?.kind ?? nullableString(meta.sourceKind),
        source,
        hallazgos: meta.hallazgos ?? [],
      }),
    );
    return savedAt;
  } catch {
    // QuotaExceeded o SecurityError — silencioso. El logSink ya capta esto.
    return null;
  }
}

/** Lee el snapshot persistido para el proyecto dado. Devuelve null si no
 *  hay o si está corrupto. Como migración suave: si no encuentra v2 en
 *  el bucket `no-project` y existe v1 (legacy global), lo migra ahí.
 *  Para proyectos con scope nunca migramos v1 — esos snapshots eran
 *  pre-feature y no podemos saber a qué proyecto correspondían. */
export function loadSnapshot(scope: ProjectScope = null): PersistedSnapshot | null {
  try {
    let wbRaw = getScopedItem(STORAGE_PREFIX, scope);
    let metaRaw = getScopedItem(META_PREFIX, scope);

    // Migración v1 → v2 SOLO para el bucket no-project: el snapshot
    // legacy era global y conviene preservarlo cuando el usuario está
    // sin proyecto, pero no asumirlo como propio de un proyecto X.
    if (!wbRaw && scopeKey(scope) === NO_PROJECT_SCOPE) {
      wbRaw = localStorage.getItem(LEGACY_V1_STORAGE);
      metaRaw = localStorage.getItem(LEGACY_V1_META);
      if (!wbRaw) {
        wbRaw = sessionStorage.getItem(LEGACY_V1_STORAGE);
        metaRaw = sessionStorage.getItem(LEGACY_V1_META);
      }
      // Si vino de v1, lo persistimos en v2 para que la próxima carga
      // ya use el path moderno y dejemos de tocar el legacy.
      if (wbRaw) {
        try {
          localStorage.setItem(workbookKey(scope), wbRaw);
          if (metaRaw) localStorage.setItem(metaKey(scope), metaRaw);
          localStorage.removeItem(LEGACY_V1_STORAGE);
          localStorage.removeItem(LEGACY_V1_META);
        } catch {
          // ignore
        }
      }
    }

    if (!wbRaw) return null;
    const workbook = normalizeWorkbookSnapshot(JSON.parse(wbRaw));
    const meta = metaRaw
      ? JSON.parse(metaRaw) as Record<string, unknown>
      : { savedAt: Date.now(), sourceName: null, sourceKind: null };
    if (!workbook) return null;
    const source = normalizeSource(meta.source ?? {
      kind: meta.sourceKind,
      original_name: meta.sourceName,
    });
    return {
      workbook,
      savedAt: savedAtOrNow(meta.savedAt),
      sourceName: source?.original_name ?? nullableString(meta.sourceName),
      sourceKind: source?.kind ?? nullableString(meta.sourceKind),
      source,
      hallazgos: Array.isArray(meta.hallazgos) ? meta.hallazgos as Hallazgo[] : undefined,
    };
  } catch {
    return null;
  }
}

/** Borra el snapshot del proyecto indicado (útil al exportar o al
 *  "empezar de cero"). */
export function clearSnapshot(scope: ProjectScope = null): void {
  try {
    removeScopedItem(STORAGE_PREFIX, scope);
    removeScopedItem(META_PREFIX, scope);
    // Si estamos limpiando no-project, también borramos el legacy v1
    // para no resucitarlo en una recarga.
    if (scopeKey(scope) === NO_PROJECT_SCOPE) {
      localStorage.removeItem(LEGACY_V1_STORAGE);
      localStorage.removeItem(LEGACY_V1_META);
      sessionStorage.removeItem(LEGACY_V1_STORAGE);
      sessionStorage.removeItem(LEGACY_V1_META);
    }
  } catch {
    // ignore
  }
}

/** Limpia el snapshot persistido en backend. Se usa cuando el usuario
 * descarta explícitamente un formulario recuperable. */
export async function clearSnapshotFromBackend(): Promise<void> {
  try {
    await apiXlsformEditorStateClear();
  } catch {
    // ignore — limpiar localStorage ya basta para la sesión local.
  }
}

// -----------------------------------------------------------------------------
// Sincronización con el backend (.pulso)
// -----------------------------------------------------------------------------
// Cuando hay proyecto activo, además de localStorage también empujamos
// el snapshot al backend vía POST /api/xlsform-editor/state. Eso lo deja
// en `s$xlsform_state` y viaja con build_pulso al .pulso.
//
// localStorage sigue siendo el primer recurso (rápido, offline) y el
// backend es el que sobrevive cierre de tab + reopen de proyecto.

/** Empuja un snapshot al backend vía /state (deprecado). No bloqueante. Se
 *  conserva para el flujo legacy mono-formulario; el multi-formulario usa
 *  `syncFormToBackend`. */
export async function syncSnapshotToBackend(
  workbook: XlsformEditorWorkbook,
  meta: FormPersistenceMeta,
): Promise<void> {
  try {
    const source = sourceFromMeta(meta);
    await apiXlsformEditorStateSave({
      workbook,
      source,
      hallazgos: meta.hallazgos ?? [],
      saved_at: Date.now(),
    });
  } catch {
    // ignore — el snapshot local sigue intacto en localStorage.
  }
}

/** Empuja un formulario concreto al backend vía POST /forms. Cuando el
 *  `formId` es el activo, el backend re-deriva el espejo `s$xlsform_state`
 *  (así los consumidores externos — Carga, Monitoreo — leen el activo
 *  fresco). No bloqueante — los errores se silencian. */
export async function syncFormToBackend(
  formId: string,
  workbook: XlsformEditorWorkbook,
  meta: FormPersistenceMeta,
): Promise<void> {
  try {
    const source = sourceFromMeta(meta);
    await apiXlsformFormSave({
      id: formId,
      name: nombresDeBiblioteca.get(formId) ?? deriveFormName(workbook, source),
      workbook,
      source,
      hallazgos: meta.hallazgos ?? [],
      saved_at: Date.now(),
    });
  } catch (err) {
    // El tope compartido (E_FORM_LIMIT) sí es significativo: la UI necesita
    // avisar y revertir la creación local. El resto de errores (red, sesión)
    // se silencian — el snapshot local sigue intacto en localStorage y el
    // próximo autosave reintenta.
    if (isFormLimitError(err)) throw err;
  }
}

/** Igual que `syncFormToBackend`, pero el fallo se propaga: lo usa lo que después lee la copia del servidor (publicar
 *  en Kobo desde "Uso y Kobo"), que no puede seguir con una versión vieja del formulario. */
export async function guardarFormularioEnServidor(
  formId: string,
  workbook: XlsformEditorWorkbook,
  meta: FormPersistenceMeta,
): Promise<void> {
  const source = sourceFromMeta(meta);
  await apiXlsformFormSave({
    id: formId,
    name: nombresDeBiblioteca.get(formId) ?? deriveFormName(workbook, source),
    workbook,
    source,
    hallazgos: meta.hallazgos ?? [],
    saved_at: Date.now(),
  });
}

/** `true` si el error propagado por el api client corresponde al tope de
 *  formularios del backend (`E_FORM_LIMIT`). El client mantiene el código
 *  dentro del mensaje (`mensaje · E_FORM_LIMIT`; legado `[E_FORM_LIMIT] …`),
 *  así que basta con inspeccionar el texto. */
export function isFormLimitError(err: unknown): boolean {
  return err instanceof Error && err.message.includes("E_FORM_LIMIT");
}

/** Trae el snapshot desde el backend. null si no hay o si falla. */
export async function loadSnapshotFromBackend(): Promise<PersistedSnapshot | null> {
  try {
    const r = await apiXlsformEditorStateLoad();
    if (!r.has_state || !r.state) return null;
    const st = r.state;
    const workbook = normalizeWorkbookSnapshot(st.workbook);
    if (!workbook) return null;
    return {
      workbook,
      savedAt: savedAtOrNow(st.saved_at),
      sourceName: nullableString(st.source?.original_name),
      sourceKind: nullableString(st.source?.kind),
      source: normalizeSource(st.source),
      hallazgos: st.hallazgos ?? [],
    };
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// Scheduler con debounce
// -----------------------------------------------------------------------------

export type PersistenceScheduler = {
  /** Solicita un guardado del formulario `formId`. Si ya hay uno pendiente,
   *  lo reinicia. */
  schedule: (
    formId: string,
    workbook: XlsformEditorWorkbook,
    meta: FormPersistenceMeta,
    scope?: ProjectScope,
  ) => void;
  /** Fuerza el guardado pendiente inmediato (cancela debounce). Usa el
   *  `formId` con el que se agendó. */
  flush: () => number | null;
  /** Flush + espera de TODOS los POST al backend en vuelo. Los flujos de
   *  guardar/duplicar proyecto lo esperan para que build_pulso serialice el
   *  último workbook y no el de hace un debounce (G-13). Nunca rechaza. */
  flushAndSync: () => Promise<void>;
  /** El último envío al motor falló y el cambio solo está en este equipo. */
  sinEnviar: () => boolean;
  /** Fuera del editor: el cambio sin enviar se conserva y solo sale si se pide reintentar. */
  dejarDeRepetir: () => void;
  /** Cancela el guardado pendiente sin escribir. */
  cancel: () => void;
};

/**
 * Crea un scheduler que debounceará llamadas a `saveSnapshot`: escribe tras la espera común
 * después de la última solicitud → escribe.
 *
 * `onSaved(savedAt)` se invoca cuando el motor confirmó el envío: antes se
 * daba por guardado con solo escribir la copia del equipo. `onError` avisa
 * del primer fallo; el envío se repite cada `REINTENTO_MS` hasta que llegue.
 */
const REINTENTO_MS = 5000;

export function createPersistenceScheduler(
  onSaved?: (savedAt: number) => void,
  delayMs = ESPERA_DE_GUARDADO_MS,
  onError?: (error: unknown) => void,
  onEstado?: (avance: AvanceDeGuardado | null, causa?: string) => void,
): PersistenceScheduler {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: {
    formId: string;
    workbook: XlsformEditorWorkbook;
    meta: FormPersistenceMeta;
    scope: ProjectScope;
    /** Sesión en la que se escribió: el formulario no se envía a la de otro proyecto. */
    sid: string | null;
  } | null = null;
  // POSTs al backend aún en vuelo. flushAndSync los espera para que un
  // guardado de proyecto no serialice la sesión antes de que aterricen.
  const inFlightSyncs = new Set<Promise<unknown>>();
  let fallido = false;
  let cancelado = false;

  const flush = (): number | null => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pending) return null;
    // Guardado local bajo la clave por-formulario + upsert del índice.
    const envio = pending;
    const ts = saveForm(envio.scope, envio.formId, envio.workbook, envio.meta);
    // Al backend: upsert del formulario en la colección; si es el activo el
    // backend re-deriva el espejo que consume el .pulso. No bloqueante para
    // el editor, pero rastreado para que flushAndSync pueda esperarlo.
    if (envio.sid !== getSession()) {
      pending = null;
      return ts;
    }
    const sync = guardarFormularioEnServidor(envio.formId, envio.workbook, envio.meta).then(
      () => {
        fallido = false;
        if (!pending) onEstado?.(null);
        // Con otra edición en espera todavía no está todo guardado.
        if (!pending && onSaved) onSaved(ts ?? Date.now());
      },
      (error: unknown) => {
        if (!fallido && onError) onError(error);
        fallido = true;
        onEstado?.("error", error instanceof Error ? error.message : "");
        // Un cambio posterior ya trae este contenido: solo se repite si no lo hay.
        if (pending || cancelado) return;
        pending = envio;
        timer = setTimeout(flush, REINTENTO_MS);
      },
    );
    inFlightSyncs.add(sync);
    void sync.finally(() => inFlightSyncs.delete(sync));
    pending = null;
    return ts;
  };

  const flushAndSync = async (): Promise<void> => {
    flush();
    await Promise.allSettled(Array.from(inFlightSyncs));
  };

  const schedule: PersistenceScheduler["schedule"] = (formId, workbook, meta, scope = null) => {
    pending = { formId, workbook, meta, scope, sid: getSession() };
    cancelado = false;
    if (!fallido) onEstado?.("guardando");
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  };

  const dejarDeRepetir = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const cancel = () => {
    dejarDeRepetir();
    onEstado?.(null);
    pending = null;
    fallido = false;
    cancelado = true;
  };

  return { schedule, flush, flushAndSync, sinEnviar: () => fallido, dejarDeRepetir, cancel };
}

// -----------------------------------------------------------------------------
// Validación de shape (defensiva al deserializar)
// -----------------------------------------------------------------------------

function isWorkbookShape(value: unknown): value is XlsformEditorWorkbook {
  return normalizeWorkbookSnapshot(value) != null;
}

function normalizeWorkbookSnapshot(value: unknown): XlsformEditorWorkbook | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const survey = normalizeSheet(v.survey, "survey", null);
  const choices = normalizeSheet(v.choices, "choices", null);
  const settings = normalizeSheet(v.settings, "settings", null);
  if (!survey || !choices || !settings) return null;
  return {
    survey,
    choices,
    settings,
    paper: normalizeSheet(v.paper, "paper", PAPER_COLUMNS),
    diagnostico: normalizeSheet(v.diagnostico, "diagnostico", null),
    // Hojas de ODK que se conservan tal cual (2026-12-02); si no vienen, no se inventan.
    ...conservada("external_choices", v.external_choices),
    ...conservada("entities", v.entities),
    ...(otrasHojas(v.otras_hojas).length ? { otras_hojas: otrasHojas(v.otras_hojas) } : {}),
    surveyMonkeyLogic: cloneSurveyMonkeyLogic(v.surveyMonkeyLogic),
  };
}

function conservada(hoja: "external_choices" | "entities", valor: unknown): Partial<XlsformEditorWorkbook> {
  const s = normalizeSheet(valor, hoja, null);
  return s ? { [hoja]: s } : {};
}

function normalizeSheet(
  value: unknown,
  fallbackName: string,
  fallbackColumns: readonly string[] | null,
): XlsformEditorSheet | null {
  if (!isPlainRecord(value)) return null;
  const v = value as Record<string, unknown>;
  const columns = Array.isArray(v.columns)
    ? v.columns.map((column) => (column == null ? "" : String(column)))
    : fallbackColumns == null ? null : [...fallbackColumns];
  if (!columns) return null;
  const rows = Array.isArray(v.rows)
    ? v.rows.map((row) => Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell))) : [])
    : [];
  return {
    name: typeof v.name === "string" ? v.name : fallbackName,
    columns,
    rows,
  };
}
