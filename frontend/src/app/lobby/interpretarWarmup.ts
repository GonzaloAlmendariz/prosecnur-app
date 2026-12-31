import type { BootJobProgress, BootWarmupResult, BootWarmupTask } from "../../api/bootClient";
import { fasesVisibles } from "../warmupFasesVisibles";
import { duracionFase } from "../warmupTiempo";
import type { WarmupModuleProgress } from "../warmupRegistry";

/**
 * Cómo se lee el warm start de un proyecto: titular, fases y porcentaje. Vivía dentro de BootGate; se extrajo sin
 * cambiar su lógica (ADR 0154) para que la tarjeta del lobby y el chip de proyectos lean el progreso crudo que el
 * proceso principal sondea igual que la pantalla de carga de un solo proyecto.
 */

export type GatePhase = "initializing" | "choose" | "opening" | "warming" | "loading" | "suite";
export type WarmupDisplayStepStatus = "pending" | "running" | "ready" | "skipped" | "timeout" | "error";
export type WarmupDisplayStep = {
  id: string;
  label: string;
  status: WarmupDisplayStepStatus;
  detail?: string;
};

const BACKEND_WARMUP_TASK_TOTAL = 14;
const COMPLETE_FRONTEND_STATUSES = new Set(["ready", "error"]);
const COMPLETE_BACKEND_STATUSES = new Set(["ready", "skipped", "timeout", "error"]);

export function projectName(path: string | null | undefined) {
  if (!path) return "Proyecto";
  const normalized = path.replace(/\\/g, "/");
  const base = normalized.split("/").filter(Boolean).pop() ?? path;
  return base.replace(/\.pulso$/i, "");
}

export function isWarmupResult(value: unknown): value is BootWarmupResult {
  return Boolean(value && typeof value === "object" && Array.isArray((value as BootWarmupResult).tasks));
}

/** Los patrones comparan sin tildes: el motor las escribe y las versiones guardadas pueden no traerlas. */
function sinTildes(texto: string | null | undefined) {
  return (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function friendlyWarmupMessage(raw: string | null | undefined, phase: GatePhase) {
  if (phase === "loading") return "Abriendo Prosecnur";
  const text = sinTildes(raw);
  if (!text || /trabajando/i.test(text) || /preparando proyecto local/i.test(text)) {
    return "Preparando proyecto";
  }
  if (/bad request|http_|warmup backend|no termino/i.test(text)) {
    return "Terminando algunos detalles";
  }
  if (/revisando cache territorial/i.test(text)) {
    return "Revisando territorio";
  }
  if (/leyendo fuentes de monitoreo/i.test(text)) {
    return "Leyendo fuentes de Monitoreo";
  }
  if (/avance y cuotas/i.test(text)) {
    return "Preparando avance y cuotas";
  }
  if (/consultas de revision/i.test(text)) {
    return "Preparando consultas de revisión";
  }
  if (/multiactor|acreditacion/i.test(text)) {
    if (/listo|preparad|complet/i.test(text)) return "Multiactor listo";
    return "Preparando multiactor";
  }
  if (/tablero telefonico/i.test(text)) {
    return "Preparando tablero telefónico";
  }
  if (/seguimiento de campo/i.test(text)) {
    return "Preparando seguimiento de campo";
  }
  if (/seguimiento piloto/i.test(text)) {
    return "Preparando seguimiento piloto";
  }
  if (/cache de mapa/i.test(text)) {
    return "Preparando mapas";
  }
  if (/preparando fuente/i.test(text)) {
    return "Leyendo fuentes de campo";
  }
  if (/hojas de ruta/i.test(text)) {
    return "Ordenando hojas de ruta";
  }
  if (/preparando validacion|revisando validaciones/i.test(text)) {
    return "Revisando validaciones";
  }
  if (/consultas internas/i.test(text)) {
    return "Preparando consultas internas";
  }
  if (/avance territorial/i.test(text)) {
    return "Calculando avance territorial";
  }
  if (/monitoreo territorial local preparado/i.test(text)) {
    return "Monitoreo territorial listo";
  }
  if (/monitoreo listo para entrar/i.test(text)) {
    return "Monitoreo listo";
  }
  if (/cartograf/i.test(text)) {
    return "Rutas y mapas";
  }
  if (/configuracion local de monitoreo/i.test(text)) {
    return "Monitoreo local";
  }
  if (/estado del editor xlsform/i.test(text)) {
    return "Formularios";
  }
  /* Los scopes del backend llegan como frases crudas ("Estado de
   * codificación disponible.") y caían al fallback, que las mostraba tal cual
   * junto a etiquetas ya traducidas. Cada scope tiene su nombre de módulo. */
  if (/estado de carga disponible/i.test(text)) {
    return "Carga local";
  }
  if (/estado de codificacion disponible/i.test(text)) {
    return "Codificación local";
  }
  if (/estado analitico disponible/i.test(text)) {
    return "Analítica local";
  }
  if (/configuracion local de graficos disponible/i.test(text)) {
    return "Gráficos locales";
  }
  if (/configuracion o curacion de dashboard disponible/i.test(text)) {
    return "Datos de Presentaciones";
  }
  if (/agenda de aulas disponible/i.test(text)) {
    return "Agenda de aulas";
  }
  if (/avance factual por canal|cobertura publicada por canal/i.test(text)) {
    return "Avance por canal";
  }
  if (/proyecto activo verificado/i.test(text)) {
    return "Proyecto local";
  }
  if (/warmup inicial completado|completado|listo/i.test(text)) {
    return "Listo";
  }
  const moduleMatch = text.match(/Preparando\s+(.+?)\.\.\./i);
  const moduleName = moduleMatch?.[1]?.toLowerCase() ?? "";
  if (moduleName.includes("proyecto")) return "Preparando proyecto";
  if (moduleName.includes("carga")) return "Cargando datos";
  if (moduleName.includes("validacion") || moduleName.includes("validación")) return "Preparando validación";
  if (moduleName.includes("codificacion") || moduleName.includes("codificación")) return "Preparando codificación";
  if (moduleName.includes("analitica") || moduleName.includes("analítica")) return "Preparando análisis";
  if (moduleName.includes("graficos") || moduleName.includes("gráficos")) return "Cargando gráficos";
  if (moduleName.includes("hojas de ruta") || moduleName.includes("mapas")) return "Preparando rutas y mapas";
  if (moduleName.includes("calculo") || moduleName.includes("cálculo")) return "Preparando cálculo de muestra";
  if (moduleName.includes("plan de trabajo") || moduleName.includes("cronograma")) return "Preparando plan de trabajo";
  if (moduleName.includes("monitoreo territorial")) return "Preparando monitoreo territorial";
  if (moduleName.includes("monitoreo")) return "Preparando monitoreo";
  if (moduleName.includes("dashboard")) return "Preparando dashboard";
  if (moduleName.includes("xlsform")) return "Cargando editor de formularios";
  if (moduleName.includes("diseno") || moduleName.includes("diseño")) return "Cargando diseño del estudio";
  /* Último recurso para un scope que todavía no tiene nombre propio: se acentúa
   * lo que el backend manda sin tildes y se le quita el punto final, para que no
   * desentone al lado de las etiquetas ya traducidas. */
  return text
    .replace(/cache/gi, "caché")
    .replace(/\bcodificacion\b/gi, "codificación")
    .replace(/\bvalidacion\b/gi, "validación")
    .replace(/\banalitic([oa])\b/gi, "analític$1")
    .replace(/\bgraficos\b/gi, "gráficos")
    .replace(/\bconfiguracion\b/gi, "configuración")
    .replace(/\bcuracion\b/gi, "curación")
    .replace(/\.$/, "")
    .replace(/\.\.\.$/, "...");
}

export function friendlyWarmupHeadline(raw: string | null | undefined, phase: GatePhase, progressPercent: number) {
  if (phase === "loading") return "Abriendo";
  const headline = friendlyWarmupMessage(raw, phase);
  return phase === "warming" && headline === "Listo" && progressPercent < 98
    ? "Terminando preparación"
    : headline;
}

export function titularDeCierre(titular: string, pasos: WarmupDisplayStep[]) {
  if (titular !== "Terminando preparación") return titular;
  const enCurso = pasos.filter((paso) => paso.status === "running");
  const propio = enCurso.find((paso) => paso.id !== "backend-progress");
  if (propio) return propio.label;
  return enCurso.length ? "Terminando los datos del proyecto" : titular;
}

export function friendlyTaskLabel(raw: string | null | undefined, fallback: string) {
  const text = (raw ?? "").trim();
  if (!text) return fallback;
  return friendlyWarmupMessage(text.replace(/\.\.\.$/, ""), "warming");
}

/** Tiempo de cada fase (L23): el que tomó, o el que lleva si está en curso. */
export type RelojFases = { ahoraMs: number; inicios: Record<string, number> };

export function warmupStepDetail(
  status: WarmupDisplayStepStatus,
  elapsedMs?: number,
  error?: string,
  tiempo?: { reloj: RelojFases; faseId: string },
) {
  if (status === "pending") return "En espera";
  if (status === "skipped") return "No aplica a este proyecto";
  if (status === "timeout") return "Continuará al entrar";
  if (status === "error") return error ? "Requiere revisión" : "No se pudo preparar";
  const duracion = duracionFase({
    status,
    elapsedMs,
    inicioMs: tiempo ? tiempo.reloj.inicios[tiempo.faseId] : undefined,
    ahoraMs: tiempo?.reloj.ahoraMs ?? 0,
  });
  if (status === "running") return duracion || "En curso";
  return duracion || "Listo";
}

function warmupScopeLabel(scope: string, family = "") {
  if (family === "acreditacion") {
    if (scope === "source") return "Fuentes multiactor";
    if (scope === "advance_summary") return "Avance multiactor";
    if (scope === "queries_summary") return "Consultas de revisión";
    if (scope === "phone_summary") return "Seguimiento telefónico";
  }
  if (family === "telefonico") {
    if (scope === "phone_summary") return "Tablero telefónico";
    if (scope === "queries_summary") return "Casos telefónicos";
  }
  if (scope === "source") return "Fuentes de Monitoreo";
  if (scope === "advance_summary") return "Avance y cuotas";
  if (scope === "queries_summary") return "Consultas de revisión";
  if (scope === "phone_summary") return "Tablero telefónico";
  if (scope === "route_summary") return "Rutas y cobertura";
  if (scope === "validation_summary") return "Validaciones";
  return friendlyTaskLabel(scope.replace(/_/g, " "), "Preparando datos");
}

function warmupScopeStatus(value: unknown): WarmupDisplayStepStatus {
  if (value === "ready" || value === "skipped" || value === "timeout" || value === "error") return value;
  return "pending";
}

export function warmupScopeSteps(task: BootWarmupTask): WarmupDisplayStep[] {
  const details = task.details ?? {};
  const scopes = Array.isArray(details.scopes) ? details.scopes : [];
  if (!scopes.length) return [];
  const family = typeof details.family === "string" ? details.family : "";
  return scopes.map((raw, index) => {
    const item = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const scope = String(item.scope ?? `scope-${index + 1}`);
    const status = warmupScopeStatus(item.status);
    const elapsedMs = typeof item.elapsed_ms === "number" ? item.elapsed_ms : undefined;
    const error = typeof item.error === "string" ? item.error : typeof item.message === "string" ? item.message : undefined;
    return {
      id: `backend:${task.id || task.module}:scope:${scope}`,
      label: warmupScopeLabel(scope, family),
      status,
      // Un alcance aplazado (Consultas sin corte guardado, project_warmup_acr_consultas.R)
      // trae su motivo: "No aplica a este proyecto" diría lo contrario.
      detail: status === "skipped" && typeof item.message === "string" && item.message
        ? item.message
        : warmupStepDetail(status, elapsedMs, error),
    };
  });
}

/** Clave del reloj de la fase de datos: una sola para todo el job (ver `warmupDisplaySteps`). */
export const BACKEND_FASE_RELOJ = "backend-progress";

/* Frontend, backend y scopes de backend son tres fuentes independientes, pero
 * sus etiquetas pasan por el mismo mapeo amigable, que a propósito colapsa
 * trabajos distintos en un mismo nombre ("Monitoreo local"). Como los `id`
 * difieren, el mismo paso llegaba a mostrarse dos veces —una en ✓ y otra
 * girando—. Se colapsa por etiqueta conservando el estado menos avanzado, que
 * es el que describe con verdad si esa parte del arranque ya terminó. */
const WARMUP_STATUS_PRIORITY: WarmupDisplayStepStatus[] = [
  "running",
  "pending",
  "error",
  "timeout",
  "ready",
  "skipped",
];

function leastAdvancedStatus(a: WarmupDisplayStepStatus, b: WarmupDisplayStepStatus) {
  return WARMUP_STATUS_PRIORITY.indexOf(a) <= WARMUP_STATUS_PRIORITY.indexOf(b) ? a : b;
}

function collapseStepsByLabel(steps: WarmupDisplayStep[]) {
  const seen = new Map<string, WarmupDisplayStep>();
  for (const step of steps.splice(0)) {
    const previous = seen.get(step.label);
    if (!previous) {
      seen.set(step.label, step);
      continue;
    }
    const merged = leastAdvancedStatus(previous.status, step.status);
    if (merged !== previous.status) {
      previous.status = merged;
      previous.detail = step.detail;
    }
  }
  steps.push(...seen.values());
}

export function warmupDisplaySteps({
  projectPath,
  frontendModules,
  backendTasks,
  backendProgress,
  backendEnabled,
  reloj,
}: {
  projectPath: string | null;
  frontendModules: Record<string, WarmupModuleProgress>;
  backendTasks: BootWarmupTask[];
  backendProgress: BootJobProgress | null;
  backendEnabled: boolean;
  reloj: RelojFases;
}): WarmupDisplayStep[] {
  const steps: WarmupDisplayStep[] = [
    {
      id: "workspace",
      label: projectPath ? "Proyecto abierto" : "Abriendo el proyecto",
      status: projectPath ? "ready" : "running",
      detail: projectName(projectPath),
    },
  ];
  const frontend = Object.values(frontendModules).map((item) => ({
    id: `frontend:${item.id}`,
    label: friendlyTaskLabel(item.label, "Preparando interfaz"),
    status: item.status as WarmupDisplayStepStatus,
    detail: warmupStepDetail(item.status as WarmupDisplayStepStatus, item.elapsed_ms, item.error, {
      reloj,
      faseId: `frontend:${item.id}`,
    }),
  }));
  const backend = backendTasks.map((item) => ({
    id: `backend:${item.id || item.module}`,
    label: friendlyTaskLabel(item.message || item.module, "Preparando datos locales"),
    status: item.status as WarmupDisplayStepStatus,
    detail: warmupStepDetail(item.status as WarmupDisplayStepStatus, item.elapsed_ms, item.error),
  }));
  const backendScopeSteps = backendTasks.flatMap(warmupScopeSteps);
  if (frontend.length) steps.push(...frontend);
  if (backend.length) steps.push(...backend);
  if (backendScopeSteps.length) steps.push(...backendScopeSteps);
  collapseStepsByLabel(steps);
  if (backendEnabled && !backend.length) {
    // 5 nov 2026: la fila se rotula por lo que hace, no con el mensaje crudo del backend (que al final vale
    // "Listo" mientras sigue girando), y su reloj cuenta desde que empezó la preparación de datos, no desde la
    // tarea actual del job (por eso retrocedía de 4:00 a 0:25 al cambiar de tarea).
    steps.push({
      id: "backend-progress",
      label: "Datos del proyecto",
      status: "running",
      detail: warmupStepDetail("running", undefined, undefined, { reloj, faseId: BACKEND_FASE_RELOJ }),
    });
  }
  steps.push({
    id: "suite",
    label: "Listo para trabajar",
    status: steps.some((item) => item.status === "running" || item.status === "pending") ? "pending" : "ready",
  });
  return fasesVisibles(steps);
}

export function warmupPercent({
  frontendModules,
  backendProgress,
  backendTasks,
  backendEnabled,
  frontendTotal,
}: {
  frontendModules: Record<string, WarmupModuleProgress>;
  backendProgress: BootJobProgress | null;
  backendTasks: BootWarmupTask[];
  backendEnabled: boolean;
  frontendTotal: number;
}) {
  const normalizedFrontendTotal = Math.max(frontendTotal, Object.keys(frontendModules).length);
  const frontendDone = Object.values(frontendModules).filter((item) => (
    COMPLETE_FRONTEND_STATUSES.has(item.status)
  )).length;
  const backendTotal = backendEnabled
    ? Math.max(
      1,
      Number(backendProgress?.total ?? 0) || backendTasks.length || BACKEND_WARMUP_TASK_TOTAL,
    )
    : 0;
  const backendTaskDone = backendTasks.length
    ? backendTasks.filter((item) => COMPLETE_BACKEND_STATUSES.has(item.status)).length
    : 0;
  const backendProgressDone = Math.max(
    0,
    Math.min(backendTotal, (Number(backendProgress?.percent ?? 0) / 100) * backendTotal),
  );
  const backendDone = Math.max(backendTaskDone, backendProgressDone);
  const total = normalizedFrontendTotal + backendTotal;
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round(100 * (frontendDone + backendDone) / total)));
}
