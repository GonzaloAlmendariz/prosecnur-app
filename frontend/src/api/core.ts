// core.ts — sesión, fetch/handle, errores ApiError, sistema y estado de sesión.
// Extraído de client.ts (split por dominio, 2026-07). Los consumidores
// importan del barrel ./client; este módulo no cambia el contrato.

import type { RepeatGrain } from "../lib/repeatIdentity";
import { lecturaDeLaApp, leerPorTurno } from "./colaDeLecturas";
import { guardarDetalle } from "./detalleParaSoporte";
import { esFalloDeRed, notificarFallo, notificarRespuesta, SinRespuestaDelMotor } from "./motorDisponible";

export type { RepeatGrain } from "../lib/repeatIdentity";

export const SESSION_KEY = "pulso.sessionId";
const APP_BASE = import.meta.env.BASE_URL || "/";

export function apiPath(path: string): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith("data:") || path.startsWith("blob:")) {
    return path;
  }

  const normalizedBase = APP_BASE === "./" ? "/" : APP_BASE;
  const base = normalizedBase.endsWith("/")
    ? normalizedBase.slice(0, -1)
    : normalizedBase;

  if (path === "/api" || path.startsWith("/api/")) {
    return `${base}${path}`;
  }
  if (path === "api" || path.startsWith("api/")) {
    return `${base}/${path}`;
  }
  return path;
}

// Invalidadores registrados por módulos de dominio: apiFetch necesita
// invalidar el warm cache de Monitoreo ante mutaciones, pero el núcleo no
// puede importar del módulo de monitoreo sin crear un ciclo. El módulo de
// monitoreo registra aquí su invalidador al cargarse.
const monitoreoMutationInvalidators: Array<() => void> = [];
export function registerMonitoreoMutationInvalidator(fn: () => void) {
  monitoreoMutationInvalidators.push(fn);
}

// Escrituras pedidas a la API (todo método que no sea de lectura). lecturaCompartida.ts lo usa para no unir una
// lectura nueva a otra que salió antes de una escritura.
let escrituras = 0;
export function escriturasHechas(): number {
  return escrituras;
}

// Escrituras que todavía no respondieron. Guardar el proyecto las espera: el motor escribe lo que tiene en ese momento.
const escriturasEnCurso = new Set<Promise<unknown>>();
/** Espera las escrituras en curso y las que ellas encadenen (hasta tres vueltas). Nunca rechaza. */
export async function esperarEscriturasEnCurso(): Promise<void> {
  for (let vuelta = 0; vuelta < 3 && escriturasEnCurso.size > 0; vuelta += 1) {
    await Promise.allSettled([...escriturasEnCurso]);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

// Cada respuesta del motor dice si el proyecto tiene cambios sin guardar. Cuando eso cambia, el indicador del
// proyecto se vuelve a leer sin esperar su consulta periódica.
let ultimosCambios: string | null = null;
function notificarCambios(res: Response) {
  const valor = typeof res?.headers?.get === "function" ? res.headers.get("X-Pulso-Cambios") : null;
  if (valor === null || valor === ultimosCambios) return;
  const primera = ultimosCambios === null;
  ultimosCambios = valor;
  if (!primera && typeof window !== "undefined") window.dispatchEvent(new Event("pulso:project-status-changed"));
}

// Guardia de escrituras (ADR 0162): con el diseño protegido, una escritura que el motor rechazaría no sale.
// La registra features/proteccionDiseno/store.ts para no crear un ciclo de imports.
type GuardiaDeEscritura = (metodo: string, ruta: string) => ApiError | null;
let guardiaDeEscritura: GuardiaDeEscritura | null = null;
export function registrarGuardiaDeEscritura(fn: GuardiaDeEscritura | null) {
  guardiaDeEscritura = fn;
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (["GET", "HEAD", "OPTIONS"].includes(String(init?.method ?? "GET").toUpperCase())) return leer(input, init);
  escrituras += 1;
  const pedido = pedir(input, init);
  escriturasEnCurso.add(pedido);
  try {
    return await pedido;
  } finally {
    escriturasEnCurso.delete(pedido);
  }
}

// Las lecturas salen por turno (colaDeLecturas.ts). Al motor le llega una sola vez la misma lectura simultánea; la clave
// lleva la sesión y las escrituras hechas, para no entregar un estado anterior a una escritura.
function leer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof input !== "string" || !/^\/?api\//.test(input) || lecturaDeLaApp(input)) return pedir(input, init);
  const metodo = String(init?.method ?? "GET").toUpperCase();
  const cabeceras = init?.headers ? JSON.stringify([...new Headers(init.headers)]) : "";
  const clave = metodo === "GET" && !init?.signal ? `${input}|${cabeceras}|${escrituras}` : null;
  const sesion = getSession();
  return leerPorTurno(clave, async (espero) => {
    // Mientras esperaba se abrió otro proyecto: la respuesta ya no es de nadie.
    if (espero && sesion !== null && getSession() !== sesion) {
      throw new DOMException("El proyecto abierto cambió", "AbortError");
    }
    return pedir(input, init);
  }, init?.signal);
}

async function pedir(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (guardiaDeEscritura && typeof input === "string") {
    const rechazo = guardiaDeEscritura(String(init?.method ?? "GET").toUpperCase(), input.split("?")[0] ?? input);
    if (rechazo) throw rechazo;
  }
  if (typeof input === "string") {
    const method = String(init?.method ?? "GET").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && /^\/?api\/monitoreo(?:\/|$)/.test(input)) {
      for (const invalidate of monitoreoMutationInvalidators) invalidate();
    }
  }
  // Cada respuesta y cada fallo de red dicen si el motor responde (motorDisponible.ts).
  try {
    const res = await globalThis.fetch(typeof input === "string" ? apiPath(input) : input, init);
    notificarRespuesta(res);
    notificarCambios(res);
    return res;
  } catch (e) {
    notificarFallo(e);
    // El mensaje del navegador ("Failed to fetch") no le dice nada a quien usa la app.
    throw esFalloDeRed(e) ? new SinRespuestaDelMotor(e) : e;
  }
}

export function getSession(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

function setSession(id: string) {
  const prev = getSession();
  localStorage.setItem(SESSION_KEY, id);
  if (prev !== id && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("pulso:session-changed", {
      detail: { old_sid: prev, new_sid: id },
    }));
  }
}

export function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { ...extra };
  const sid = getSession();
  if (sid) h["X-Pulso-Session"] = sid;
  return h;
}

// Contrato de presentación de errores (identidad verbal v1.2): el mensaje
// explica qué pasó; el código `E_*` queda visible pero AL FINAL, tras «·»,
// para que la UI lo pinte en mono sin que encabece el error. El código viaja
// también como propiedad tipada (`code`) para que los consumidores no
// dependan de parsear el string; los matcheos existentes por
// `message.includes("E_X")` siguen funcionando porque el código permanece
// dentro del mensaje.
export class ApiError extends Error {
  readonly code: string;
  /** Datos del error que el motor adjunta para la pantalla (`error.details`). */
  readonly detalles: unknown;
  constructor(code: string, message: string, detalles: unknown = null) {
    super(`${message} · ${code}`);
    this.name = "ApiError";
    this.code = code;
    this.detalles = detalles;
  }
}

// `collection_contract_problem_lines()` (api/R/collection_contracts.R) arma
// cada entrada de `details.problems` como "<path> [<code>]: <detalle>" — el
// `detalle` ya es la frase legible que el motor escribió para un humano; el
// `<path> [<code>]` es la mitad para debug. Sin esto, `handle()` solo veía
// `error.message` (el resumen genérico del contrato roto) y el detalle por
// campo se perdía siempre, para TODA la app: no solo Accesos, cualquier
// `E_*_INVALID` de collection_* con varios problemas a la vez.
function summarizeProblems(details: unknown): string {
  const problems = (details as { problems?: unknown } | null | undefined)?.problems;
  if (!Array.isArray(problems) || !problems.length) return "";
  const seen = new Set<string>();
  for (const raw of problems) {
    if (typeof raw !== "string") continue;
    const detail = (raw.match(/\]:\s*(.+)$/)?.[1] ?? raw).trim();
    if (detail) seen.add(detail);
  }
  const uniques = Array.from(seen);
  if (!uniques.length) return "";
  const shown = uniques.slice(0, 3);
  const restante = uniques.length - shown.length;
  return ` · ${shown.join(" · ")}${restante > 0 ? ` (+${restante} más)` : ""}`;
}

// Mensaje de fallo de descarga bajo el mismo contrato: qué pasó + cómo
// seguir. `raw` (body del backend) solo se anexa como detalle si es corto
// y legible (ni JSON/HTML ni multilínea) — nunca se vuelca el body crudo.
export function downloadFailedMessage(status: number, raw = ""): string {
  const base = `No se pudo descargar el archivo (HTTP ${status}). Reintenta; si persiste, revisa la conexión con el motor.`;
  const detail = raw.trim();
  const legible = detail.length > 0
    && detail.length < 120
    && !/[{<]/.test(detail)
    && !detail.includes("\n");
  return legible ? `${base} · ${detail}` : base;
}

function rutaSinParametros(url: string | undefined): string {
  return (url ?? "").replace(/^[a-z]+:\/\/[^/]+/i, "").split("?")[0] || "sin dirección";
}

export async function handle<T>(res: Response): Promise<T> {
  const sidHeader = res.headers.get("X-Pulso-Session");
  if (sidHeader) {
    setSession(sidHeader);
    // Cuando el backend cambia el sid (típicamente al cargar un demo o
    // al responder a /api/session si la sesión vieja ya no existía),
    // emitimos un evento global para que el SessionContext y los hooks
    // con cache module-level se enteren y se invaliden / re-hidraten.
    // Sin esto, al cambiar de demo el frontend quedaba con variables,
    // presets y templates del demo anterior porque los caches son por
    // módulo y nadie los reciclaba.
  }
  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    let body: any = {};
    if (raw.trim()) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = {};
      }
    }
    const code = body?.error?.code ?? body?.code ?? `HTTP_${res.status}`;
    const fallbackMessage = mensajeSinCuerpoLegible(res.status, raw);
    const message = (body?.error?.message ?? body?.message ?? fallbackMessage)
      + summarizeProblems(body?.error?.details);
    // E_NO_SESSION: el backend no reconoce el sid que tenemos en
    // localStorage. Típicamente porque el backend se reinició (sesiones
    // en memoria, no persistidas). Disparamos un evento global que
    // SessionContext captura para mostrar un banner claro al usuario
    // en vez de dejar el error crudo contaminando los pickers.
    if (code === "E_DISENO_PROTEGIDO" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pulso:diseno-protegido"));
    }
    if (code === "E_NO_SESSION" && typeof window !== "undefined") {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new CustomEvent("pulso:session-lost"));
    }
    guardarDetalle(message, {
      codigo: code,
      estado: res.status,
      ruta: rutaSinParametros(res.url),
      tecnico: typeof body?.error?.tecnico === "string" ? body.error.tecnico : undefined,
    });
    throw new ApiError(code, message, body?.error?.details ?? null);
  }
  // Una respuesta 200 que no es JSON (la página del SPA cuando la ruta no existe, un proxy que
  // contesta HTML) reventaba con el SyntaxError del navegador ("Unexpected token '<'") en el panel.
  // Los dobles de prueba de `Response` a veces solo traen `json()`.
  if (typeof res.text !== "function") return res.json();
  const texto = await res.text();
  if (!texto.trim()) return null as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new ApiError(
      "E_RESPUESTA_ILEGIBLE",
      "El motor respondió algo que la app no pudo leer. Reintenta; si se repite, cierra la app y ábrela de nuevo.",
    );
  }
}

/**
 * El mensaje de un error cuyo cuerpo no es el JSON del motor. Un texto corto y de una línea
 * (el motor a veces responde así) se muestra tal cual; una página HTML, un volcado largo o
 * un cuerpo vacío se cambian por la causa según el estado HTTP.
 */
export function mensajeSinCuerpoLegible(status: number, raw: string): string {
  const texto = raw.trim();
  const legible = texto.length > 0
    && texto.length <= 200
    && !texto.includes("\n")
    && !/^\s*</.test(texto)
    && !/<\/?(html|body|head|pre|!doctype)/i.test(texto);
  if (legible) return texto;
  if (status === 404) return "La app pidió algo que el motor no tiene. Recarga la vista; si se repite, la versión del motor y la de la pantalla no coinciden.";
  if (status === 413) return "El archivo es demasiado grande para subirlo.";
  if (status >= 500) return "El motor de la app no pudo responder a este pedido. Reintenta; si se repite, cierra la app y ábrela de nuevo.";
  return `El motor rechazó el pedido (HTTP ${status}).`;
}

export async function apiHealth() {
  return handle<{ ok: boolean; version: string; prosecnur_version: string; time: string }>(
    await apiFetch("/api/system/health", { headers: headers() })
  );
}

// Bootstrap session: si el backend arrancó con PULSO_BOOTSTRAP_PROJECT,
// devuelve el sid de la sesión pre-cargada. Útil para que herramientas
// externas (Claude Code, scripts) levanten el stack con un .pulso ya
// abierto sin pasar por la UI. El backend "consume" el sid una vez —
// recargas posteriores reciben sid=null y se comportan normalmente.
export async function apiSystemBootstrap() {
  return handle<{ sid: string | null }>(
    await apiFetch("/api/system/bootstrap", { headers: headers() })
  );
}

/** Vocabulario de `s$estudio$topology_declared` (api/R/session_store.R). Es la
    decisión que el usuario tomó en Plan, no cómo el motor trata las bases: eso
    último es `processing_mode` y arranca en "multibase" para todo estudio. */
export type CargaTopologyDeclared = "single" | "separate" | "integrated" | "independent";

export type DiagnosticInfo = {
  ok: boolean;
  quarto: {
    available: boolean;
    r_package: boolean;
    cli_path: string | null;
    cli_version: string | null;
    install_url: string;
    required_for: string;
  };
};

export async function apiSystemDiagnostic() {
  return handle<DiagnosticInfo>(
    await apiFetch("/api/system/diagnostic", { headers: headers() })
  );
}

export async function apiCreateSession(options: { fresh?: boolean } = {}) {
  const path = options.fresh ? "/api/session?fresh=1" : "/api/session";
  const res = await apiFetch(path, { method: "POST", headers: headers() });
  const body = await handle<{ session_id: string; reused: boolean }>(res);
  setSession(body.session_id);
  return body;
}

export type SessionState = {
  session_id: string;
  created_at: string;
  xlsform: boolean;
  data: boolean;
  instrumento_parsed: boolean;
  data_previewed: boolean;
  plan_built: boolean;
  auditoria_run: boolean;
  codif_familias_generated: boolean;
  codif_familias_loaded: boolean;
  codif_plantilla_template: boolean;
  codif_plantilla_codigos_loaded: boolean;
  codif_aplicado: boolean;
  analitica_prep_ok: boolean;
  analitica_codebook_ok: boolean;
  /** Analítica › Entrega: por entregable, su archivo más reciente en Entregables/Procesamiento junto al .pulso; la base final, además por formato ("base-final.sav"). */
  entregables_en_carpeta?: Partial<Record<string, { archivo: string; fecha: string }>>;
  analitica_frecuencias_ok: boolean;
  analitica_cruces_ok: boolean;
  analitica_spss_ok: boolean;
  analitica_dim_ok: boolean;
  analitica_multibase_available: boolean;
  analitica_multibase_ok: boolean;
  analitica_panel_ok: boolean;
  /** D6: la base que lee Analítica, "panel" o "" (las mediciones). */
  analitica_base_derivada?: string;
  analitica_ficha_tecnica_ok: boolean;
  analitica_fuente: string | null;
  analitica_fuente_detalle?: AnaliticaFuenteDetalle | null;
  hojas_ruta_ok: boolean;
  graficos_ppt_ok: boolean;
  graficos_word_ok: boolean;
  /** Bases del estudio sin PPT ni Word. Los dos flags de arriba son de la base
      ACTIVA y en multibase daban la etapa por hecha con bases vacías. */
  graficos_bases_sin_mazo?: string[];
  // --- Estudio (multi-base, v0.2+) ---
  estudio_nombre: string | null;
  /** TRUE si la sesión tiene un estudio inicializado. NO es una señal de
      intención: la carga simple también inicializa el estudio. Para saber qué
      declaró el usuario, leer `estudio_topology_declared`. */
  has_estudio: boolean;
  estudio_processing_mode?: "multibase" | "independent_siblings" | string | null;
  /** Organización que el usuario declaró en Plan; null mientras no decida.
      Desempata "carga simple" de "multibase con una sola base todavía", que en
      el resto del estado son indistinguibles. */
  estudio_topology_declared?: CargaTopologyDeclared | null;
  /** Plan de ingreso declarado en Monitoreo; no implica haber escaneado fuentes. */
  processing_intake_mode?: "multibase" | "independent_siblings" | string | null;
  processing_intake_entries_count?: number;
  active_base?: string | null;
  /** Entradas guardadas en el estudio, tablas dependientes incluidas (ADR 0157). */
  n_bases: number;
  /** Encuestas del estudio, sin las tablas de sus grupos que se repiten (ADR 0157). */
  n_bases_principales?: number;
  bases_nombres: string[];
  /** Registros de la base activa en la sesión, antes de la limpieza; null si no se leyó. */
  active_data_rows?: number | null;
  /**
   * Enlace de la base activa con la revisión publicada del Editor. Está aquí
   * —y no solo en `/api/estudio`— porque Carga consulta el estudio únicamente
   * en modo multibase, que es justo donde este enlace no hace falta explicar.
   */
  instrument_revision_binding?: string | null;
  /**
   * Revisión que usa la base activa y la última publicada de su formulario. Sin
   * enlace el backend manda `null` o un objeto vacío: se lee con
   * `vigenciaDeRevision` (features/carga/InstrumentRevisionBindingNotice.tsx).
   */
  instrument_revision_vigencia?: { revision_no?: number; ultima_no?: number; al_dia?: boolean } | null;
};

export type AnaliticaFuenteFile = {
  file_id: string;
  filename: string;
  kind: string;
  ext: string;
};

export type AnaliticaFuenteBase = {
  nombre: string;
  xlsform: AnaliticaFuenteFile | null;
  data: AnaliticaFuenteFile | null;
  available: boolean;
};

export type AnaliticaFuenteDetalle = {
  actual: string | null;
  original: {
    label: string;
    available: boolean;
    bases: AnaliticaFuenteBase[];
  };
  codificada: {
    label: string;
    available: boolean;
    bases: AnaliticaFuenteBase[];
  };
};

export async function apiSessionState() {
  return handle<SessionState>(await apiFetch("/api/session/state", { headers: headers() }));
}

export function downloadUrl(file_id: string) {
  // Pasamos el sid como query param porque los <a href> nativos del
  // browser no mandan headers custom. El endpoint backend acepta ambos
  // (header o ?sid=), con el header teniendo prioridad.
  const sid = getSession();
  const qs = sid ? `?sid=${encodeURIComponent(sid)}` : "";
  return apiPath(`/api/files/${file_id}/download${qs}`);
}

/**
 * URL de un archivo del file store para mostrarlo en línea (`<img src>`,
 * previsualización). Es la misma ruta que `downloadUrl`; el nombre distinto
 * separa "ver" de "entregar" para el ratchet de entregas (ADR 0133).
 */
export function urlDelArchivo(file_id: string): string {
  return downloadUrl(file_id);
}

/**
 * URL para abrir un archivo del file store en un visor (`<iframe>` de PDF),
 * en línea y con `nombre` como último segmento de la ruta: el visor de PDF de
 * Chromium titula con ese segmento cuando el PDF no trae título.
 */
export function urlParaVerArchivo(file_id: string, nombre: string): string {
  const sid = getSession();
  const qs = sid ? `?sid=${encodeURIComponent(sid)}` : "";
  const limpio = nombre.replace(/[\\/]+/g, "_").trim() || "archivo";
  return apiPath(`/api/files/${file_id}/ver/${encodeURIComponent(limpio)}${qs}`);
}
