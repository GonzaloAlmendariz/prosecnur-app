import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { hrefSinParamDeProyecto } from "../lib/navegacion/direccion";
import {
  Check,
  Clock,
  Folder,
  FolderOpen,
  FolderSearch,
  Loader2,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { formatRelativeDate } from "../components/RecentProjectCard";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES, moduleChromeVars } from "../lib/modules";
import { RecorridoCarga, SegmentosRecorrido } from "./carga/RecorridoCarga";
import { PantallaDeCarga } from "./PantallaDeCarga";
import "./selector-proyecto.css";
import { useAhora } from "./WarmupReloj";
import {
  TIEMPO_WARMUP_INICIAL,
  formatReloj,
  normalizarEstimacionWarmup,
  tiempoWarmupReducer,
  type WarmupEstimacion,
} from "./warmupTiempo";
import {
  bootAdoptarSesion,
  bootApiCreateSession,
  bootApiHealth,
  bootApiJobStatus,
  bootApiProjectOpen,
  bootApiProjectSave,
  bootApiProjectStatus,
  bootApiProjectManifestPeek,
  bootApiProjectWarmup,
  bootApiProjectWarmupPlan,
  bootApiSystemBootstrap,
  type BootJobSnapshot,
  type BootJobProgress,
  type BootManifestPeekItem,
  type BootWarmupPlan,
  type BootWarmupResult,
  type BootWarmupTask,
} from "../api/bootClient";
import { isPublicMode } from "../lib/runtime";
import { ChooserChrome } from "./BootChrome";
import { Lobby } from "./lobby/Lobby";
import { apiDeProyectos } from "./lobby/useProyectosAbiertos";
import { instalarLobbyDeQa } from "./lobby/mockProyectosDev";
import type { RecentProject } from "../features/project/types";
import {
  warmupFrontendModules,
  warmupModuleIds,
  markBackendMonitoreoWarmupReady,
  resetWarmupModulesComplete,
  WARMUP_MODULES,
  type WarmupModuleProgress,
} from "./warmupRegistry";
import { destinoWarmup } from "./destinoWarmup";
import { BOOT_MODULE_STATE_LABEL, projectModuleLights } from "./lobby/lucesDeModulos";
import { IsotipoCarga } from "./marca/IsotipoCarga";
import {
  BACKEND_FASE_RELOJ,
  friendlyWarmupHeadline,
  isWarmupResult,
  projectName,
  titularDeCierre,
  warmupDisplaySteps,
  warmupPercent,
  type GatePhase,
  type WarmupDisplayStep,
} from "./lobby/interpretarWarmup";
import { causaDelError } from "../components/errorPresentation";
import { ErrorDeApertura } from "./ErrorDeApertura";

// Sólo desarrollo: `?qaLobby=<escenario>` simula `prosecnurApi.projects` para mirar el lobby sin Electron.
if (import.meta.env.DEV && typeof window !== "undefined") instalarLobbyDeQa();

type AppSuiteModule = {
  default: ComponentType;
};

type BootGateProps = {
  loadSuite: () => Promise<AppSuiteModule>;
};

const BOOT_BUDGET_MS = 320000;
const BOOT_FRONTEND_TASK_TIMEOUT_MS = 300000;
const BACKEND_POLL_MS = 1000;
const BOOT_PROJECT_STATUS_KEY = "pulso.bootProject";
const VISUAL_QA_WARMUP_FLAG_KEY = "pulso.visualQaWarmup";
const VISUAL_QA_WARMUP_MODULES_KEY = "pulso.visualQaWarmupModuleIds";
const VISUAL_QA_SKIP_BACKEND_KEY = "pulso.visualQaSkipBackendWarmup";
const VISUAL_QA_RECENTS_KEY = "pulso.visualQaRecents";
const FALLBACK_FRONTEND_WARMUP_MODULES = ["home", "procesamiento", "carga", "monitoreo", "monitoreo_datos"];
const FALLBACK_BACKEND_WARMUP_MODULES = ["project", "carga", "monitoreo"];
const BACKEND_MONITOREO_WARMUP_MODULES = new Set(["monitoreo", "monitoreo_territorial"]);
const BACKEND_COVERED_FRONTEND_MODULES = ["monitoreo_datos"];

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function dirname(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  const normalized = path.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  if (idx <= 0) return undefined;
  return path.slice(0, idx);
}


function readDevProjectPath() {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  const raw =
    url.searchParams.get("devPulso") ??
    url.searchParams.get("devProject") ??
    url.searchParams.get("pulso");
  const path = raw?.trim() ?? "";
  return path || null;
}

// Saca el `?pulso=` una vez abierto el proyecto y deja intacto el resto de la
// dirección (`?modo=`, `?seccion=`, `?pestana=`, `?panel=`): esos niveles son
// justamente lo que tiene que sobrevivir al warm start para que un enlace
// profundo aterrice donde prometió. Contrato: `lib/navegacion/direccion.ts`.
function clearDevProjectPath() {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  const nextUrl = hrefSinParamDeProyecto(window.location.href);
  window.history.replaceState(window.history.state, "", nextUrl);
}

// Al abrir un proyecto, el usuario aterriza en el Home del proyecto (cards
// de avance), no en la ruta que dejó el proyecto anterior — ese módulo
// podría ni estar activo en el proyecto nuevo. La ruta previa solo se
// respeta cuando vino explícita por deep-link de dev (?pulso=... + ruta).
function resetRouteToProjectHome() {
  if (typeof window === "undefined") return;
  const base =
    import.meta.env.BASE_URL && import.meta.env.BASE_URL !== "/"
      ? import.meta.env.BASE_URL.replace(/\/$/, "")
      : "";
  const home = `${base}/`;
  const url = new URL(window.location.href);
  if (url.pathname === home) return;
  window.history.replaceState(window.history.state, "", home);
}

function shouldUseDevQaWarmupSkip() {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  const url = new URL(window.location.href);
  return url.searchParams.get("qaWarmup") === "skip";
}

/**
 * Recientes falsos para QA visual del strip en navegador (sin Electron).
 * Dev-only, mismo patrón que los demás flags `pulso.visualQa*`:
 * `localStorage.setItem("pulso.visualQaRecents", JSON.stringify([{path,name,opened_at}]))`.
 * En Electron nunca se consulta (los recientes reales tienen prioridad).
 */
function readVisualQaRecents(): RecentProject[] {
  if (!import.meta.env.DEV || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VISUAL_QA_RECENTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { path: string; name: string; opened_at?: unknown } =>
          Boolean(
            item &&
              typeof (item as { path?: unknown }).path === "string" &&
              typeof (item as { name?: unknown }).name === "string",
          ),
      )
      .map((item) => ({
        path: item.path,
        name: item.name,
        opened_at: String(item.opened_at ?? ""),
      }));
  } catch {
    return [];
  }
}

function readVisualQaWarmupModuleIds() {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  if (shouldUseDevQaWarmupSkip()) return ["monitoreo"];
  try {
    if (window.localStorage.getItem(VISUAL_QA_WARMUP_FLAG_KEY) !== "1") return null;
    const valid = new Set(warmupModuleIds());
    const ids = (window.localStorage.getItem(VISUAL_QA_WARMUP_MODULES_KEY) ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item && valid.has(item));
    return ids.length ? Array.from(new Set(ids)) : null;
  } catch {
    return null;
  }
}

/**
 * El plan de warmup se calcula en el backend sobre la sesión viva
 * (`.project_warmup_plan(sid)` lee `session_get(sid)`): depende del proyecto
 * YA abierto, así que solo puede pedirse DESPUÉS de `project/open` o
 * `project/save` — solaparlo con el open cambiaría la respuesta (saldría el
 * plan del proyecto anterior o el fallback). Lo que sí se solapa es la
 * espera: la petición parte apenas el proyecto está en la sesión y viaja en
 * paralelo con los IPC de recientes de Electron, que no dependen del plan.
 * Devuelve null cuando el override de QA visual va a ignorar el plan, para
 * no gastar un round-trip que nadie leerá. El catch interno evita un
 * unhandled rejection si runWarmStart no llega a consumir la promesa.
 */
function startWarmupPlanFetch(): Promise<BootWarmupPlan | null> | null {
  if (readVisualQaWarmupModuleIds()) return null;
  return bootApiProjectWarmupPlan().catch(() => null);
}

function shouldSkipVisualQaBackendWarmup() {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  if (shouldUseDevQaWarmupSkip()) return true;
  try {
    return window.localStorage.getItem(VISUAL_QA_SKIP_BACKEND_KEY) === "1";
  } catch {
    return false;
  }
}


function backendWarmupCoversMonitoreo(moduleIds: string[], backendEnabled: boolean) {
  return backendEnabled && moduleIds.some((id) => BACKEND_MONITOREO_WARMUP_MODULES.has(id));
}

function backendCoveredFrontendModuleIds({
  frontendModuleIds,
  backendModuleIds,
  backendEnabled,
  explicitFrontendOverride,
}: {
  frontendModuleIds: string[];
  backendModuleIds: string[];
  backendEnabled: boolean;
  explicitFrontendOverride: boolean;
}) {
  if (explicitFrontendOverride) return [];
  if (!backendWarmupCoversMonitoreo(backendModuleIds, backendEnabled)) return [];
  return frontendModuleIds.filter((id) => BACKEND_COVERED_FRONTEND_MODULES.includes(id));
}

function backendSnapshotCoversFrontendModules(
  snapshot: BootJobSnapshot<BootWarmupResult> | null,
  plannedBackendModuleIds: string[],
) {
  if (!snapshot || snapshot.status !== "done" || !isWarmupResult(snapshot.result_data)) return false;
  const expectedModules = plannedBackendModuleIds.filter((id) => BACKEND_MONITOREO_WARMUP_MODULES.has(id));
  if (!expectedModules.length) return false;
  return expectedModules.every((id) => {
    const task = snapshot.result_data.tasks.find((item) => item.id === id || item.module === id);
    return task?.status === "ready" || task?.status === "skipped";
  });
}


function rememberBootProject(path: string) {
  try {
    window.sessionStorage.setItem(
      BOOT_PROJECT_STATUS_KEY,
      JSON.stringify({ path, name: projectName(path) }),
    );
  } catch {
    // sessionStorage puede fallar en contextos restringidos; el backend
    // seguirá siendo la fuente de verdad cuando la suite monte.
  }
}


export default function BootGate({ loadSuite }: BootGateProps) {
  const [phase, setPhase] = useState<GatePhase>("initializing");
  // 6 nov 2026 (Gonzalo: «por un milisegundo apareció la pantalla de carga antigua»): mientras inicializa, el
  // arranque que ya sabe que abre un proyecto (deep-link de dev o archivo de lanzamiento) pinta la pantalla de
  // carga desde el primer cuadro, no el selector de proyectos.
  const [arranqueDirecto, setArranqueDirecto] = useState(() => Boolean(readDevProjectPath()));
  const [error, setError] = useState("");
  const [appVersion, setAppVersion] = useState("");
  const [manualPath, setManualPath] = useState("");
  const [recents, setRecents] = useState<RecentProject[]>([]);
  const [peeks, setPeeks] = useState<Record<string, BootManifestPeekItem>>({});
  const [activeProjectPath, setActiveProjectPath] = useState<string | null>(null);
  const [suite, setSuite] = useState<ComponentType | null>(null);
  const [frontendModules, setFrontendModules] = useState<Record<string, WarmupModuleProgress>>({});
  const [frontendWarmupTotal, setFrontendWarmupTotal] = useState(WARMUP_MODULES.length);
  const [backendProgress, setBackendProgress] = useState<BootJobProgress | null>(null);
  const [backendTasks, setBackendTasks] = useState<BootWarmupTask[]>([]);
  const [backendWarmupEnabled, setBackendWarmupEnabled] = useState(true);
  const [backgroundWarmup, setBackgroundWarmup] = useState(false);
  const [deadlineReached, setDeadlineReached] = useState(false);
  const [warmupMessage, setWarmupMessage] = useState("Preparando proyecto local...");
  const [displayProgressPercent, setDisplayProgressPercent] = useState(0);
  // Reloj del warm start (L23): inicio, estimación aprendida e inicio de cada fase.
  const [tiempo, despacharTiempo] = useReducer(tiempoWarmupReducer, TIEMPO_WARMUP_INICIAL);
  const mountedRef = useRef(true);
  const suiteLoadRef = useRef<Promise<void> | null>(null);
  // Descarga del chunk de AppSuite (singleton). Se dispara en paralelo con el
  // warmup para que al cerrar el gate el suite ya esté en caché; si la descarga
  // falla (red/reload del dev server), se limpia el ref y enterSuite reintenta.
  const suitePrefetchRef = useRef<Promise<AppSuiteModule> | null>(null);

  const prefetchSuite = useCallback(() => {
    if (!suitePrefetchRef.current) {
      suitePrefetchRef.current = loadSuite().catch((err) => {
        suitePrefetchRef.current = null;
        throw err;
      });
    }
    return suitePrefetchRef.current;
  }, [loadSuite]);

  const hasElectron = typeof window !== "undefined" && Boolean(window.prosecnurApi);
  // ADR 0154: con varios proyectos (Electron con `prosecnurApi.projects`) el BootGate es el lobby. Fuera de Electron
  // y en el modo público sigue el flujo de un solo proyecto.
  const [proyectosApi] = useState(() => (isPublicMode() ? null : apiDeProyectos()));
  const [comandoLobby, setComandoLobby] = useState<{ id: number; nombre: string } | null>(null);
  const busy = phase === "initializing" || phase === "opening" || phase === "warming" || phase === "loading";

  const refreshRecents = useCallback(async () => {
    if (!window.prosecnurApi) {
      // Navegador (sin Electron): sin recientes reales; en dev se puede
      // sembrar el strip con el flag pulso.visualQaRecents para QA visual.
      setRecents(readVisualQaRecents());
      return;
    }
    try {
      const list = await window.prosecnurApi.getRecentProjects();
      if (mountedRef.current) setRecents(list ?? []);
    } catch {
      if (mountedRef.current) setRecents([]);
    }
  }, []);

  // Enriquecimiento best-effort de las tarjetas de recientes: lee SOLO el
  // manifest de cada .pulso (nunca state.rds) para pintar los módulos vivos
  // sin abrir el proyecto. No bloquea el render; las luces rellenan solas.
  // Corre siempre que haya recientes (en navegador el strip se siembra con
  // pulso.visualQaRecents para QA visual).
  useEffect(() => {
    if (phase !== "choose" || recents.length === 0) return;
    const missing = recents
      .map((recent) => recent.path)
      .filter((path) => path && !(path in peeks))
      .slice(0, 8);
    if (missing.length === 0) return;
    let cancelled = false;
    void (async () => {
      try {
        const { items } = await bootApiProjectManifestPeek(missing);
        if (cancelled || !mountedRef.current) return;
        setPeeks((prev) => {
          const next = { ...prev };
          for (const item of items) next[item.path] = item;
          // Marcar rutas intentadas para no reintentar en bucle.
          for (const path of missing) {
            if (!(path in next)) {
              next[path] = {
                path,
                exists: false,
                readable: false,
                project_name: null,
                processing_mode: null,
                n_bases: null,
                n_files: null,
                saved_at: null,
                size: null,
              };
            }
          }
          return next;
        });
      } catch {
        /* peek es best-effort: las tarjetas quedan sin métricas */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, hasElectron, recents, peeks]);

  const enterSuite = useCallback(async () => {
    if (suiteLoadRef.current) return suiteLoadRef.current;
    setPhase("loading");
    suiteLoadRef.current = (async () => {
      // Reutiliza la descarga lanzada al inicio del warmup; si aquella falló,
      // prefetchSuite ya limpió su ref y esto vuelve a intentar el import.
      const mod = await prefetchSuite();
      if (!mountedRef.current) return;
      setSuite(() => mod.default);
      setPhase("suite");
    })();
    return suiteLoadRef.current;
  }, [prefetchSuite]);

  const pollBackendWarmup = useCallback(async (jobId: string) => {
    while (mountedRef.current) {
      const snap = await bootApiJobStatus<BootWarmupResult>(jobId);
      if (!mountedRef.current) return snap;
      const progress = snap.progress && "phase" in snap.progress ? snap.progress : null;
      setBackendProgress(progress);
      if (progress && progress.phase !== "done") {
        despacharTiempo({ tipo: "fase", id: BACKEND_FASE_RELOJ, ahoraMs: Date.now() });
      }
      if (progress?.message) setWarmupMessage(progress.message);
      if (isWarmupResult(snap.result_data)) {
        setBackendTasks(snap.result_data.tasks);
      }
      if (snap.status === "done" || snap.status === "error" || snap.status === "cancelled") {
        if (snap.status !== "done") {
          const message = typeof snap.error === "string" ? snap.error : "No pudimos preparar todo ahora.";
          setWarmupMessage(message);
        }
        return snap;
      }
      await sleep(BACKEND_POLL_MS);
    }
    return null;
  }, []);

  const runWarmStart = useCallback(async (
    path: string,
    opts?: { warmupPlanPromise?: Promise<BootWarmupPlan | null> | null },
  ) => {
    // Prefetch del chunk de AppSuite en paralelo con el warmup: solo descarga,
    // NO monta nada antes del gate (enterSuite sigue siendo el único punto de
    // montaje). El catch evita un unhandled rejection; el reintento vive en
    // enterSuite vía prefetchSuite.
    void prefetchSuite().catch(() => {});
    rememberBootProject(path);
    setActiveProjectPath(path);
    setPhase("warming");
    despacharTiempo({ tipo: "continuar", ahoraMs: Date.now() });
    setDeadlineReached(false);
    setBackgroundWarmup(false);
    setBackendProgress(null);
    setBackendTasks([]);
    setFrontendModules({});
    setWarmupMessage("Preparando proyecto local...");
    resetWarmupModulesComplete();
    markBackendMonitoreoWarmupReady(false);

    const visualQaWarmupModuleIds = readVisualQaWarmupModuleIds();
    const skipBackendWarmup = shouldSkipVisualQaBackendWarmup();
    // Si openProject/createProject ya lanzó la petición del plan (solapada
    // con los IPC de recientes), aquí solo se espera; el camino directo
    // (proyecto ya abierto en la sesión al arrancar) la pide recién ahora.
    const plan = visualQaWarmupModuleIds
      ? null
      : await (opts?.warmupPlanPromise ?? bootApiProjectWarmupPlan().catch(() => null));
    despacharTiempo({ tipo: "estimar", estimacion: normalizarEstimacionWarmup(plan?.estimacion) });
    const rawPlannedFrontendModuleIds = visualQaWarmupModuleIds ??
      (Array.isArray(plan?.frontend_modules) && plan.frontend_modules.length
        ? plan.frontend_modules
        : FALLBACK_FRONTEND_WARMUP_MODULES);
    const plannedBackendModuleIds = Array.isArray(plan?.backend_modules) && plan.backend_modules.length
      ? plan.backend_modules
      : FALLBACK_BACKEND_WARMUP_MODULES;
    const backendWarmupActive = !skipBackendWarmup;
    const backendCoveredFrontendIds = backendCoveredFrontendModuleIds({
      frontendModuleIds: rawPlannedFrontendModuleIds,
      backendModuleIds: plannedBackendModuleIds,
      backendEnabled: backendWarmupActive,
      explicitFrontendOverride: Boolean(visualQaWarmupModuleIds),
    });
    const backendCoveredFrontendIdSet = new Set(backendCoveredFrontendIds);
    const plannedFrontendModuleIds = rawPlannedFrontendModuleIds.filter((id) => !backendCoveredFrontendIdSet.has(id));
    setFrontendWarmupTotal(rawPlannedFrontendModuleIds.length);
    setBackendWarmupEnabled(backendWarmupActive);
    setDisplayProgressPercent(1);

    const recordFrontendProgress = (progress: WarmupModuleProgress) => {
      if (!mountedRef.current) return;
      if (progress.status === "running") {
        despacharTiempo({ tipo: "fase", id: `frontend:${progress.id}`, ahoraMs: Date.now() });
      }
      setFrontendModules((prev) => ({ ...prev, [progress.id]: progress }));
    };

    const frontendPromise = warmupFrontendModules(recordFrontendProgress, {
      concurrency: 3,
      moduleIds: plannedFrontendModuleIds,
      taskTimeoutMs: BOOT_FRONTEND_TASK_TIMEOUT_MS,
    });

    const backendPromise = skipBackendWarmup
      ? Promise.resolve(null)
      : bootApiProjectWarmup({ mode: "full", budget_ms: BOOT_BUDGET_MS, modules: plannedBackendModuleIds })
        .then((job) => {
          despacharTiempo({ tipo: "estimar", estimacion: normalizarEstimacionWarmup(job) });
          return pollBackendWarmup(job.job_id);
        })
        .then(async (snapshot) => {
          if (
            backendCoveredFrontendIds.length &&
            backendSnapshotCoversFrontendModules(snapshot, plannedBackendModuleIds)
          ) {
            markBackendMonitoreoWarmupReady(true);
            await warmupFrontendModules(recordFrontendProgress, {
              concurrency: 1,
              moduleIds: backendCoveredFrontendIds,
              taskTimeoutMs: BOOT_FRONTEND_TASK_TIMEOUT_MS,
            });
          }
          return snapshot;
        })
        .catch((err) => {
          if (mountedRef.current) {
            // Es el título de la pantalla de apertura: la causa en llano, sin el código.
            setWarmupMessage(causaDelError(err instanceof Error ? err.message : String(err)));
          }
          return null;
        });

    const combined = Promise.allSettled([frontendPromise, backendPromise]);
    const gate = await Promise.race([
      combined,
      sleep(BOOT_BUDGET_MS).then(() => "deadline" as const),
    ]);

    if (!mountedRef.current) return;
    if (gate === "deadline") {
      setDeadlineReached(true);
      setBackgroundWarmup(true);
    }
    await enterSuite();
    void combined.finally(() => {
      if (!mountedRef.current) return;
      setBackgroundWarmup(false);
    });
  }, [enterSuite, pollBackendWarmup, prefetchSuite]);

  const openProject = useCallback(async (pathOpt?: string | null, opts?: { preserveRoute?: boolean }) => {
    setError("");
    setPhase("opening");
    despacharTiempo({ tipo: "iniciar", ahoraMs: Date.now() });
    try {
      let chosenPath = pathOpt?.trim() || "";
      if (!chosenPath) {
        if (!window.prosecnurApi) {
          chosenPath = manualPath.trim();
        } else {
          chosenPath = await window.prosecnurApi.openProjectDialog({ defaultPath: dirname(activeProjectPath) }) ?? "";
        }
      }
      if (!chosenPath) {
        setPhase("choose");
        return;
      }
      const opened = await bootApiProjectOpen(chosenPath);
      const finalPath = opened.project_path || chosenPath;
      // Con el proyecto ya en la sesión, el plan de warmup viaja en paralelo
      // con los IPC de recientes (ver startWarmupPlanFetch).
      const warmupPlanPromise = startWarmupPlanFetch();
      clearDevProjectPath();
      if (!opts?.preserveRoute) resetRouteToProjectHome();
      if (window.prosecnurApi) {
        await window.prosecnurApi.pushRecentProject(finalPath).catch(() => []);
      }
      await refreshRecents();
      await runWarmStart(finalPath, { warmupPlanPromise });
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
      setPhase("choose");
    }
  }, [activeProjectPath, manualPath, refreshRecents, runWarmStart]);

  const createProject = useCallback(async (pathOpt?: string | null) => {
    setError("");
    setPhase("opening");
    try {
      let chosenPath = pathOpt?.trim() || "";
      if (!chosenPath) {
        if (!window.prosecnurApi) {
          chosenPath = manualPath.trim();
        } else {
          chosenPath = await window.prosecnurApi.saveProjectDialog("MiProyecto", {
            defaultPath: dirname(activeProjectPath),
          }) ?? "";
        }
      }
      if (!chosenPath) {
        setPhase("choose");
        return;
      }
      await bootApiCreateSession({ fresh: true });
      const saved = await bootApiProjectSave(chosenPath, projectName(chosenPath));
      // Igual que en openProject: el proyecto ya vive en la sesión, así que
      // el plan de warmup se solapa con los IPC de recientes.
      const warmupPlanPromise = startWarmupPlanFetch();
      resetRouteToProjectHome();
      if (window.prosecnurApi) {
        await window.prosecnurApi.pushRecentProject(saved.path).catch(() => []);
      }
      await refreshRecents();
      await runWarmStart(saved.path, { warmupPlanPromise });
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
      setPhase("choose");
    }
  }, [activeProjectPath, manualPath, refreshRecents, runWarmStart]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
      if (isPublicMode()) {
        await enterSuite();
        return;
      }
      setPhase("initializing");
      if (proyectosApi) {
        try {
          const recentsPromise = refreshRecents();
          const healthPromise = bootApiHealth().catch(() => null);
          // La ventana ya aloja un proyecto (main la cargó con `enter`): se toma su sesión y se entra directo, sin
          // pantalla de carga. La preparación ya corrió en el proceso principal.
          const actual = await proyectosApi.current().catch(() => null);
          if (cancelled || !mountedRef.current) return;
          if (actual?.sid) {
            bootAdoptarSesion(actual.sid);
            rememberBootProject(actual.path);
            markBackendMonitoreoWarmupReady(actual.estado === "listo");
            void healthPromise;
            await enterSuite();
            return;
          }
          const health = await healthPromise;
          const v = (health?.prosecnur_version || health?.version || "").trim();
          if (v && !cancelled && mountedRef.current) setAppVersion(v);
          await recentsPromise;
        } catch (err) {
          if (cancelled || !mountedRef.current) return;
          setError(err instanceof Error ? err.message : String(err));
        }
        if (!cancelled && mountedRef.current) setPhase("choose");
        return;
      }
      try {
        // health y bootstrap viajan juntos: health no decide nada que
        // bootstrap necesite, y ninguno de los dos emite X-Pulso-Session,
        // así que no hay carrera de sesión. bootstrap conserva su catch
        // propio (nunca rechaza); si health cae, el await de abajo lleva al
        // mismo estado de error de siempre sin unhandled rejection.
        const bootstrapPromise = bootApiSystemBootstrap().catch(() => ({ sid: null as string | null }));
        // El archivo de lanzamiento se pide una sola vez, al inicio, y se reutiliza abajo: así se sabe temprano
        // si el arranque abre un proyecto sin consumir la respuesta dos veces.
        const launchPathPromise: Promise<string | null | undefined> =
          window.prosecnurApi?.getLaunchProject?.().catch(() => null) ?? Promise.resolve(null);
        void launchPathPromise.then((ruta) => {
          if (ruta && !cancelled && mountedRef.current) setArranqueDirecto(true);
        });
        // Los recientes viven en IPC de Electron (o localStorage en dev) y
        // no dependen de la sesión: se refrescan en paralelo con toda la
        // cadena bootstrap→status→session. refreshRecents nunca rechaza.
        const recentsPromise = refreshRecents();
        const health = await bootApiHealth();
        if (!cancelled && mountedRef.current) {
          const v = (health?.prosecnur_version || health?.version || "").trim();
          if (v) setAppVersion(v);
        }
        // El orden de decisión bootstrap→status→session se mantiene intacto:
        // bootstrap decide qué corre después.
        const boot = await bootstrapPromise;
        const bootSid = typeof boot.sid === "string" && boot.sid.trim() ? boot.sid : null;
        let status = !bootSid ? await bootApiProjectStatus().catch(() => null) : null;
        if (!bootSid && !status?.has_project) await bootApiCreateSession();
        await recentsPromise;
        if (cancelled || !mountedRef.current) return;

        const devPath = readDevProjectPath();
        const launchPath = await launchPathPromise;
        const autoPath = devPath || launchPath || "";
        if (autoPath) {
          // El deep-link de dev (?pulso=) trae la ruta a propósito; el resto
          // de aperturas aterrizan en el Home del proyecto.
          await openProject(autoPath, { preserveRoute: Boolean(devPath) });
          return;
        }

        status = status ?? await bootApiProjectStatus().catch(() => null);
        if (status?.has_project && status.path) {
          await runWarmStart(status.path);
          return;
        }
        setPhase("choose");
      } catch (err) {
        if (cancelled || !mountedRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
        setPhase("choose");
      }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const handleClosed = () => {
      if (proyectosApi) {
        // Con varios proyectos, cerrar desde dentro libera el proyecto en el proceso principal (que pregunta si
        // guardar y apaga su backend) y la ventana vuelve al lobby.
        void (async () => {
          const actual = await proyectosApi.current().catch(() => null);
          if (actual) await proyectosApi.close(actual.id).catch(() => undefined);
          await proyectosApi.showLobby().catch(() => undefined);
        })();
        return;
      }
      try {
        window.sessionStorage.removeItem(BOOT_PROJECT_STATUS_KEY);
      } catch {
        // El cierre de proyecto no debe depender de storage del navegador.
      }
      suiteLoadRef.current = null;
      setSuite(null);
      setActiveProjectPath(null);
      setBackendProgress(null);
      setBackendTasks([]);
      setFrontendModules({});
      resetWarmupModulesComplete();
      setFrontendWarmupTotal(WARMUP_MODULES.length);
      setBackendWarmupEnabled(true);
      setBackgroundWarmup(false);
      setDeadlineReached(false);
      setArranqueDirecto(false);
      setWarmupMessage("Selecciona un proyecto .pulso para continuar.");
      setDisplayProgressPercent(0);
      setPhase("choose");
      void refreshRecents();
    };
    window.addEventListener("pulso:project-closed", handleClosed);
    return () => window.removeEventListener("pulso:project-closed", handleClosed);
  }, [proyectosApi, refreshRecents]);

  useEffect(() => {
    if (!window.prosecnurApi) return undefined;
    const cleanup = window.prosecnurApi.onMenuCommand((command) => {
      if (phase === "suite") return;
      if (proyectosApi) {
        // "Abrir reciente" del menú lo abre main directamente; abrir y crear pasan por el IPC de proyectos.
        if (command === "project:new" || command === "project:open") {
          setComandoLobby((previo) => ({ id: (previo?.id ?? 0) + 1, nombre: command }));
        }
        return;
      }
      if (command === "project:new") {
        void createProject();
      } else if (command === "project:open") {
        void openProject();
      } else if (command.startsWith("project:openRecent:")) {
        void openProject(command.slice("project:openRecent:".length));
      }
    });
    return cleanup;
  }, [createProject, openProject, phase, proyectosApi]);

  const quitarReciente = useCallback(async (path: string) => {
    const list = await window.prosecnurApi?.removeRecentProject(path).catch(() => null);
    if (list) setRecents(list);
  }, []);

  const rawWarmupPercent = warmupPercent({
    frontendModules,
    backendProgress,
    backendTasks,
    backendEnabled: backendWarmupEnabled,
    frontendTotal: frontendWarmupTotal,
  });
  const isProgressPhase = phase === "warming" || phase === "loading" || backgroundWarmup;
  const targetProgressPercent = isProgressPhase
    ? Math.max(1, rawWarmupPercent)
    : rawWarmupPercent;
  useEffect(() => {
    if (!isProgressPhase) {
      setDisplayProgressPercent(0);
      return;
    }
    setDisplayProgressPercent((prev) => Math.max(prev, targetProgressPercent));
  }, [isProgressPhase, targetProgressPercent]);
  const progressPercent = isProgressPhase
    ? Math.max(1, displayProgressPercent, targetProgressPercent)
    : rawWarmupPercent;
  // El reloj también corre mientras se abre el archivo: la pantalla de carga ya se muestra en esa fase.
  const ahoraMs = useAhora(isProgressPhase || ((phase === "opening" || phase === "initializing") && tiempo.inicioMs != null));
  const transcurridoMs = tiempo.inicioMs === null ? 0 : Math.max(0, ahoraMs - tiempo.inicioMs);
  const displayWarmupSteps = warmupDisplaySteps({
    projectPath: activeProjectPath,
    frontendModules,
    backendTasks,
    backendProgress,
    backendEnabled: backendWarmupEnabled,
    reloj: { ahoraMs, inicios: tiempo.inicios },
  });
  // 5 nov 2026: al final del arranque la barra pasaba más de un minuto en 93 % con «Terminando preparación» sin
  // decir qué faltaba. El titular nombra lo que de verdad se está esperando.
  const warmupHeadline = titularDeCierre(friendlyWarmupHeadline(warmupMessage, phase, progressPercent), displayWarmupSteps);
  if (suite) {
    const Suite = suite;
    return (
      <>
        <Suite />
        {backgroundWarmup && (
          <div className="boot-background-warmup" role="status">
            <span>{deadlineReached ? "Terminando preparación" : "Preparando"}</span>
            <span>{formatReloj(transcurridoMs)}</span>
          </div>
        )}
      </>
    );
  }

  if (proyectosApi) {
    // Mientras se pregunta si la ventana aloja un proyecto no se pinta el lobby: si lo aloja, se entra directo.
    return (
      <main className="boot-shell is-lobby" data-boot-phase={phase}>
        {phase === "choose" ? (
          <Lobby
            api={proyectosApi}
            version={appVersion}
            recientes={recents}
            peeks={peeks}
            onRecientesCambian={refreshRecents}
            onQuitarReciente={(path) => void quitarReciente(path)}
            comando={comandoLobby}
            errorArranque={error}
          />
        ) : null}
      </main>
    );
  }

  const isWarmupPhase =
    phase === "warming" || phase === "loading" || ((phase === "initializing" || phase === "opening") && arranqueDirecto);

  return (
    <main
      className={`boot-shell ${isWarmupPhase ? "is-warmup" : ""}`}
      data-boot-phase={phase}
      data-boot-progress={isWarmupPhase ? progressPercent : undefined}
    >
      {isWarmupPhase ? (
        <WarmupView
          projectPath={activeProjectPath}
          message={warmupHeadline}
          transcurridoMs={transcurridoMs}
          estimacion={tiempo.estimacion}
          progressPercent={progressPercent}
          steps={displayWarmupSteps}
        />
      ) : (
      <section className="boot-panel" aria-live="polite">
        {(
          <>
            <ChooserView
              phase={phase}
              busy={busy}
              error={error}
              recents={recents}
              peeks={peeks}
              manualPath={manualPath}
              hasElectron={hasElectron}
              onManualPathChange={setManualPath}
              onOpen={() => void openProject()}
              onCreate={() => void createProject()}
              onOpenRecent={(path) => void openProject(path)}
              onRemoveRecent={(path) => void quitarReciente(path)}
            />
            <ChooserChrome version={appVersion} hasElectron={hasElectron} disabled={busy} />
          </>
        )}
      </section>
      )}
    </main>
  );
}

function phaseLabel(phase: GatePhase) {
  if (phase === "initializing") return "Conectando";
  if (phase === "opening") return "Abriendo";
  if (phase === "warming") return "Preparando";
  if (phase === "loading") return "Entrando";
  if (phase === "suite") return "Listo";
  return "Selecciona proyecto";
}

/**
 * Isotipo de la identidad (branding/logo/prosecnur-isotipo.svg, ADR 0132): la Trenza, con su firma de arranque
 * —los hilos se tuercen y se asientan en la pose quieta—. Vive en el chunk de entrada: sólo depende de app/marca,
 * que no importa nada, y de `--pulso-primary`, que boot.css define para este chunk.
 */
function BootBrandMark() {
  return (
    <span className="boot-mark" aria-hidden="true">
      <IsotipoCarga modo="firma" fondo="var(--pulso-primary)" />
    </span>
  );
}

function ChooserView({
  phase,
  busy,
  error,
  recents,
  peeks,
  manualPath,
  hasElectron,
  onManualPathChange,
  onOpen,
  onCreate,
  onOpenRecent,
  onRemoveRecent,
}: {
  phase: GatePhase;
  busy: boolean;
  error: string;
  recents: RecentProject[];
  peeks: Record<string, BootManifestPeekItem>;
  manualPath: string;
  hasElectron: boolean;
  onManualPathChange: (value: string) => void;
  onOpen: () => void;
  onCreate: () => void;
  onOpenRecent: (path: string) => void;
  onRemoveRecent: (path: string) => void;
}) {
  const [managing, setManaging] = useState(false);
  // Al vaciarse la lista (o si solo queda uno) salir del modo edición para no
  // dejar el botón "Listo" colgado sobre un estado vacío.
  const canManage = recents.length > 0;
  useEffect(() => {
    if (!canManage && managing) setManaging(false);
  }, [canManage, managing]);

  return (
    <div
      className="boot-welcome"
      data-phase={phase}
      // El BootGate no declaraba NADA: sin puente de navegación, sin marca de
      // readiness y sin pantalla de warm start. Cualquier medición que cayera
      // aquí recibía `sin-marca-de-readiness`, un mensaje que culpa a la VISTA
      // que se pretendía medir cuando lo que pasa es que la sesión no tiene
      // proyecto. Medido el 2026-08-25: así se explicaron los rojos de
      // `def-explorador` y `marco-poblacion`, que ninguna hipótesis sobre esas
      // pestañas conseguía justificar.
      //
      // Se marca con `data-boot-gate`, NO con `data-audit-ready`: declararlo
      // listo haría que el QA capturara ESTA pantalla creyendo que es la
      // pestaña pedida — cambiar un rojo honesto por un verde falso. Quien lo
      // interpreta es el puente (lib/navegacion/runtime.ts), que devuelve el
      // motivo `sin-proyecto-abierto`.
      data-boot-gate="sin-proyecto"
    >
      <div className="boot-hero">
        <div className="boot-hero-brand">
          <BootBrandMark />
          <div className="boot-hero-id">
            <p className="boot-kicker">Prosecnur</p>
            <h1>¿Qué proyecto quieres avanzar hoy?</h1>
          </div>
        </div>
        {/* Con un error a la vista, el aviso toma el lugar de la presentación: a 1024x768 los dos juntos
            empujaban "Crear proyecto" sobre el pie. */}
        {error ? (
          <ErrorDeApertura error={error} />
        ) : (
          <p className="boot-hero-tagline">
            Cada proyecto vive en un archivo <code>.pulso</code> con su
            instrumento, sus datos y su avance.
          </p>
        )}

        {!hasElectron && (
          <label className="boot-path-field">
            <span>Ruta del proyecto</span>
            <input
              value={manualPath}
              onChange={(event) => onManualPathChange(event.target.value)}
              placeholder="/ruta/al/proyecto.pulso"
            />
          </label>
        )}

        <div className="boot-actions">
          <button
            type="button"
            className="boot-action-card boot-action-card-primary"
            onClick={onOpen}
            disabled={busy}
          >
            <span className="boot-action-card-head">
              <FolderOpen size={18} aria-hidden="true" />
              <span>{hasElectron ? "Abrir proyecto…" : "Abrir proyecto"}</span>
            </span>
            <span className="boot-action-card-hint">
              {hasElectron ? "Elige un .pulso existente en tu equipo" : "Ingresa la ruta al .pulso a abrir"}
            </span>
          </button>
          <button
            type="button"
            className="boot-action-card"
            onClick={onCreate}
            disabled={busy}
          >
            <span className="boot-action-card-head">
              <Plus size={18} aria-hidden="true" />
              <span>{hasElectron ? "Crear proyecto…" : "Crear proyecto"}</span>
            </span>
            <span className="boot-action-card-hint">
              {hasElectron ? "Empieza un .pulso nuevo desde cero" : "Ingresa la ruta donde guardar el .pulso"}
            </span>
          </button>
        </div>

        {(phase === "initializing" || phase === "opening") && (
          <span className={`boot-status boot-status-${phase}`}>
            <span className="boot-status-dot" aria-hidden="true" />
            {phaseLabel(phase)}
          </span>
        )}
      </div>

      <div className="boot-recents">
        <div className="boot-recents-head">
          <div className="boot-recents-title">
            <Clock size={15} aria-hidden="true" />
            <h2>Proyectos recientes</h2>
            {recents.length > 0 && <span className="boot-recents-count">{recents.length}</span>}
          </div>
          {canManage && (
            <button
              type="button"
              className={`boot-recents-edit ${managing ? "is-active" : ""}`}
              onClick={() => setManaging((value) => !value)}
              disabled={busy}
            >
              {managing ? <Check size={13} aria-hidden="true" /> : <Pencil size={13} aria-hidden="true" />}
              <span>{managing ? "Listo" : "Editar"}</span>
            </button>
          )}
        </div>
        {recents.length ? (
          <div className={`boot-recent-list ${managing ? "is-managing" : ""}`} role="list" aria-label="Proyectos recientes">
            {recents.map((recent) => (
              <BootRecentRow
                key={recent.path}
                name={recent.name || projectName(recent.path)}
                path={recent.path}
                openedAt={recent.opened_at}
                peek={peeks[recent.path]}
                busy={busy}
                managing={managing}
                onOpen={() => onOpenRecent(recent.path)}
                onRemove={() => onRemoveRecent(recent.path)}
              />
            ))}
          </div>
        ) : (
          <div className="boot-empty">
            {/* La silueta de las tarjetas que van a llegar (5 nov 2026): el vacío dice qué forma tendrá. */}
            <div className="boot-empty-fantasmas" aria-hidden="true">
              {Array.from({ length: 6 }, (_, idx) => (
                <span className="boot-empty-fantasma" key={idx}><i /><i /><b /></span>
              ))}
            </div>
            <div className="boot-empty-mensaje">
              <FolderSearch size={22} aria-hidden="true" />
              <strong>Sin proyectos recientes</strong>
              <span>Abre o crea un proyecto y aparecerá aquí para volver rápido.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tarjeta de proyecto para la torre de control. El proyecto reporta sus
 * módulos vivos como una fila de luces con el color característico de cada
 * módulo (MODULE_TONES vía las vars --pulso-module-* replicadas en boot.css,
 * porque theme.css aún no cargó en el chunk de entrada). El resumen viaja en
 * manifest.json (modules_summary) y se lee sin abrir el proyecto.
 */
function BootRecentRow({
  name,
  path,
  openedAt,
  peek,
  busy,
  managing,
  onOpen,
  onRemove,
}: {
  name: string;
  path: string;
  openedAt?: string | null;
  peek?: BootManifestPeekItem;
  busy?: boolean;
  managing: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const dateLabel = useMemo(() => formatRelativeDate(openedAt), [openedAt]);
  const lights = useMemo(() => projectModuleLights(peek), [peek]);
  return (
    <div className={`boot-recent-row ${busy ? "is-busy" : ""} ${managing ? "is-managing" : ""}`} role="listitem">
      <button
        type="button"
        className="boot-project-open"
        onClick={managing ? undefined : onOpen}
        disabled={busy}
        aria-disabled={managing || undefined}
        title={path}
        aria-label={managing ? `${name} — modo edición` : `Abrir ${name}`}
      >
        <span className="boot-project-top">
          <span className="boot-project-icon" aria-hidden="true">
            {busy ? <Loader2 size={15} className="boot-recent-spin" /> : <Folder size={15} />}
          </span>
          <strong className="boot-project-name">{name}</strong>
          {dateLabel && <span className="boot-project-date">{dateLabel}</span>}
        </span>
        {lights.length > 0 && (
          <span className="boot-project-modules" aria-label={`Módulos de ${name}`}>
            {lights.map((light) => (
              <span
                key={light.slug}
                className={`boot-project-module is-${light.state}`}
                title={`${light.label} — ${BOOT_MODULE_STATE_LABEL[light.state] ?? light.state}`}
                style={{
                  "--boot-mod-accent": light.accent,
                  "--boot-mod-soft": light.soft,
                  "--boot-mod-border": light.border,
                } as CSSProperties}
              >
                <light.Icon size={12} strokeWidth={2.1} aria-hidden="true" />
              </span>
            ))}
          </span>
        )}
      </button>
      <button
        type="button"
        className="boot-recent-remove"
        onClick={onRemove}
        disabled={busy}
        aria-label={`Quitar ${name} de recientes`}
        title="Quitar de recientes"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

/** El arranque del proyecto dibuja la pantalla de carga de la app (PantallaDeCarga) en disposición «recorrido». */
function WarmupView({
  projectPath,
  message,
  transcurridoMs,
  estimacion,
  progressPercent,
  steps,
}: {
  projectPath: string | null;
  message: string;
  transcurridoMs: number;
  estimacion: WarmupEstimacion;
  progressPercent: number;
  steps: WarmupDisplayStep[];
}) {
  // 3 nov 2026 (Gonzalo): la preparación toma el color del módulo de destino; en el Home queda el azul de marca.
  const destino = useMemo(
    () => (typeof window === "undefined" ? null : destinoWarmup(window.location.pathname)),
    [],
  );
  const modulo = destino?.modulo ?? null;
  return (
    <PantallaDeCarga
      alto="ventana"
      style={modulo ? moduleChromeVars(modulo) : undefined}
      conTono={Boolean(modulo)}
      datos={{ "data-boot-message": message, "data-modulo-destino": modulo?.slug }}
      // 6 nov 2026 (Gonzalo, propuesta «Fondo de carga de Prosecnur»): la carga del proyecto es el Recorrido de
      // los siete módulos, con la lámina angosta a la izquierda y la barra de módulos debajo.
      disposicion="recorrido"
      fondo={<RecorridoCarga transcurridoMs={transcurridoMs} />}
      bajoLamina={<SegmentosRecorrido transcurridoMs={transcurridoMs} />}
      ceja={destino ? `Abriendo ${destino.rotulo}` : "Abriendo el proyecto"}
      sujeto={projectName(projectPath)}
      titulo={message}
      porcentaje={Math.min(100, progressPercent)}
      transcurridoMs={transcurridoMs}
      estimacion={estimacion}
      fases={steps.map((step) => ({ id: step.id, label: step.label, status: step.status, lectura: step.detail }))}
    />
  );
}
