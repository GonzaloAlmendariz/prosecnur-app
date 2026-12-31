import type { ProsecnurApi, ProyectoAbierto, ProyectosAbiertosApi, RecentProject } from "../../features/project/types";

/**
 * Sólo desarrollo: un `window.prosecnurApi.projects` simulado para mirar el lobby y el chip de proyectos en el
 * navegador, sin Electron (ADR 0154). Se activa con `?qaLobby=<escenario>`:
 *  - `vacio`: primer uso, sin recientes;
 *  - `recientes`: recientes y ningún abierto;
 *  - `preparando`: uno preparándose, desplegado;
 *  - `dos`: uno listo y otro preparándose;
 *  - `tope`: tres abiertos (listo, preparando y en espera);
 *  - `fallo`: uno abierto cuya preparación falló y otro cuyo motor se detuvo;
 *  - `dentro`: la ventana aloja un proyecto listo y otro se prepara. Toma la sesión de `?qaSid=` o, si falta, de
 *    `/api/system/bootstrap` (que la entrega una sola vez), así que pide un backend con un proyecto abierto.
 * Los datos son de muestra para la captura, no de un estudio. Nunca se instala en producción.
 */
export type EscenarioLobby = "vacio" | "recientes" | "preparando" | "dos" | "tope" | "fallo" | "dentro";

const ESCENARIOS: readonly EscenarioLobby[] = ["vacio", "recientes", "preparando", "dos", "tope", "fallo", "dentro"];

const AHORA = Date.now();
const HORA = 3600_000;

const RECIENTES: RecentProject[] = [
  { path: "/Volumes/Pulso/Muestra A/estudio_a.pulso", name: "estudio_a", opened_at: new Date(AHORA - 2 * HORA).toISOString() },
  { path: "/Volumes/Pulso/Muestra B/estudio_b.pulso", name: "estudio_b", opened_at: new Date(AHORA - 26 * HORA).toISOString() },
  { path: "/Volumes/Pulso/Muestra C/estudio_c.pulso", name: "estudio_c", opened_at: new Date(AHORA - 4 * 24 * HORA).toISOString() },
  { path: "/Volumes/Pulso/Muestra D/estudio_d.pulso", name: "estudio_d", opened_at: new Date(AHORA - 9 * 24 * HORA).toISOString() },
  { path: "/Volumes/Pulso/Muestra E/estudio_e.pulso", name: "estudio_e", opened_at: new Date(AHORA - 20 * 24 * HORA).toISOString() },
];

const NOMBRES: Record<string, string> = {
  estudio_a: "Estudio de muestra A",
  estudio_b: "Estudio de muestra B",
  estudio_c: "Estudio de muestra C",
  estudio_d: "Estudio de muestra D",
  estudio_e: "Estudio de muestra E",
};

const MODULOS: Record<string, string[]> = {
  estudio_a: ["calc-muestra", "editor-xlsform", "monitoreo", "procesamiento", "dashboard"],
  estudio_b: ["calc-muestra", "editor-xlsform", "material-campo", "monitoreo"],
  estudio_c: ["calc-muestra", "editor-xlsform", "hojas-ruta", "monitoreo", "procesamiento"],
  estudio_d: ["calc-muestra", "editor-xlsform", "material-campo", "monitoreo", "procesamiento", "dashboard"],
  estudio_e: ["editor-xlsform", "procesamiento"],
};

function clave(path: string) {
  return (path.split("/").pop() ?? path).replace(/\.pulso$/, "");
}

// Colores distintos para ver en el simulador cómo se distinguen los proyectos.
const COLORES_QA: Record<string, string> = { estudio_a: "petroleo", estudio_b: "burdeos", estudio_c: "ocre", estudio_d: "indigo", estudio_e: "bosque" };

function proyecto(path: string, estado: ProyectoAbierto["estado"], inicioHaceMs: number, puerto: number): ProyectoAbierto {
  return {
    id: `qa-${clave(path)}`,
    path,
    nombre: NOMBRES[clave(path)] ?? clave(path),
    color: COLORES_QA[clave(path)] ?? "marino",
    estado,
    port: estado === "abriendo" ? 0 : puerto,
    sid: estado === "abriendo" ? null : `qa-sid-${clave(path)}`,
    alojaLobby: puerto === 8787,
    abiertoEn: AHORA - inicioHaceMs - 3000,
    warmup: {
      estimacion: null,
      jobId: estado === "preparando" || estado === "listo" ? `job-${clave(path)}` : null,
      inicioMs: estado === "preparando" || estado === "listo" ? AHORA - inicioHaceMs : null,
      progress: null,
      result: null,
    },
    error: null,
    autoEntrar: false,
  };
}

/** Avance simulado de un warmup: tareas del backend que se van cerrando con el tiempo. */
function simularProgreso(p: ProyectoAbierto, ahora: number, totalMs: number): ProyectoAbierto {
  if (p.estado !== "preparando" || p.warmup.inicioMs === null) return p;
  const tareas = [
    { id: "project", module: "project", message: "Proyecto activo verificado", ms: 0.06 },
    { id: "graficos", module: "graficos", message: "Configuración local de gráficos disponible.", ms: 0.14 },
    { id: "xlsform", module: "xlsform", message: "Estado del editor XLSForm", ms: 0.24 },
    { id: "monitoreo", module: "monitoreo", message: "Preparando consultas de revisión", ms: 0.78 },
    { id: "carga", module: "carga", message: "Estado de carga disponible.", ms: 0.92 },
  ];
  const t = Math.min(0.97, (ahora - p.warmup.inicioMs) / totalMs);
  const listas = tareas.filter((x) => x.ms <= t);
  const enCurso = tareas.find((x) => x.ms > t);
  return {
    ...p,
    warmup: {
      ...p.warmup,
      progress: { phase: "running", current: listas.length, total: tareas.length, percent: Math.round(t * 100), message: enCurso?.message ?? "Listo" },
      // Como el job real: result_data llega al terminar; mientras corre sólo hay progreso.
      result: null,
    },
  };
}

function escenarioInicial(escenario: EscenarioLobby): ProyectoAbierto[] {
  const [a, b, c, d] = RECIENTES.map((r) => r.path);
  if (escenario === "preparando") return [proyecto(c, "preparando", 58_000, 8787)];
  if (escenario === "dos") return [{ ...proyecto(a, "listo", 300_000, 8787), sinGuardar: true }, proyecto(b, "preparando", 9_000, 8788)];
  if (escenario === "tope") return [proyecto(a, "listo", 300_000, 8787), proyecto(c, "preparando", 141_000, 8788), proyecto(d, "espera", 0, 8789)];
  if (escenario === "fallo") {
    return [
      { ...proyecto(a, "error", 0, 8787), error: "La lectura de las bases no terminó: el archivo de respuestas no se pudo leer.", motorActivo: true },
      { ...proyecto(b, "error", 0, 8788), error: "El motor de este proyecto se detuvo.", motorActivo: false },
    ];
  }
  if (escenario === "dentro") return [proyecto(a, "listo", 300_000, 8787), proyecto(b, "preparando", 24_000, 8788)];
  return [];
}

export function escenarioDeQa(): EscenarioLobby | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  const valor = new URL(window.location.href).searchParams.get("qaLobby");
  return ESCENARIOS.includes(valor as EscenarioLobby) ? (valor as EscenarioLobby) : null;
}

export function crearApiSimulada(escenario: EscenarioLobby, opciones: { sidActual?: () => Promise<string | null> } = {}) {
  let lista = escenarioInicial(escenario);
  const oyentes = new Set<(l: ProyectoAbierto[]) => void>();
  const totalMs = 90_000;
  const vista = () => lista.map((p) => simularProgreso(p, Date.now(), totalMs));
  const emitir = () => {
    const actual = vista();
    oyentes.forEach((cb) => cb(actual));
  };
  const temporizador = typeof window !== "undefined" ? window.setInterval(emitir, 1000) : 0;
  let recientes = escenario === "vacio" ? [] : [...RECIENTES];

  const projects: ProyectosAbiertosApi = {
    tope: 3,
    list: async () => vista(),
    onChange: (cb) => {
      oyentes.add(cb);
      return () => oyentes.delete(cb);
    },
    open: async (path) => {
      const ruta = path ?? RECIENTES.find((r) => !lista.some((p) => p.path === r.path))?.path;
      if (!ruta) return { ok: false, code: "E_CANCELADO", message: "" };
      const ya = lista.find((p) => p.path === ruta);
      if (ya) return { ok: true, id: ya.id };
      if (lista.length >= 3) return { ok: false, code: "E_TOPE", message: "Hay 3 proyectos abiertos." };
      const prepara = lista.some((p) => p.estado === "preparando");
      lista = [...lista, proyecto(ruta, prepara ? "espera" : "preparando", 0, 8790 + lista.length)];
      emitir();
      return { ok: true, id: lista[lista.length - 1].id };
    },
    create: async () => ({ ok: false, code: "E_CANCELADO", message: "" }),
    enter: async () => undefined,
    close: async (id) => {
      lista = lista.filter((p) => p.id !== id);
      if (!lista.some((p) => p.estado === "preparando")) {
        const siguiente = lista.find((p) => p.estado === "espera");
        if (siguiente) lista = lista.map((p) => (p === siguiente ? { ...p, estado: "preparando", warmup: { ...p.warmup, inicioMs: Date.now() } } : p));
      }
      emitir();
      return { ok: true };
    },
    current: async () => {
      if (escenario !== "dentro") return null;
      const sid = (await opciones.sidActual?.()) ?? null;
      const propio = vista()[0];
      return propio ? { ...propio, sid: sid ?? propio.sid } : null;
    },
    save: async (id) => {
      lista = lista.map((p) => (p.id === id ? { ...p, sinGuardar: false } : p));
      emitir();
      return { ok: true };
    },
    showLobby: async () => undefined,
  };

  const api: Partial<ProsecnurApi> = {
    projects,
    getRecentProjects: async () => recientes,
    removeRecentProject: async (path: string) => {
      recientes = recientes.filter((r) => r.path !== path);
      return recientes;
    },
    pushRecentProject: async () => recientes,
    getLaunchProject: async () => null,
    onMenuCommand: () => () => undefined,
    openProjectDialog: async () => null,
    saveProjectDialog: async () => null,
  };
  return { api, detener: () => window.clearInterval(temporizador) };
}

/** Luces de módulos de los recientes de muestra (lo que daría `manifest-peek`). */
export function peekSimulado(path: string) {
  const k = clave(path);
  const modulos = MODULOS[k];
  if (!modulos) return null;
  return {
    path,
    exists: true,
    readable: true,
    project_name: NOMBRES[k] ?? null,
    project_color: COLORES_QA[k] ?? null,
    processing_mode: null,
    n_bases: null,
    n_files: null,
    saved_at: null,
    size: null,
    modules_summary: { version: 1, states: Object.fromEntries(modulos.map((m) => [m, "active"])) },
  };
}

/**
 * Instala la API simulada si la dirección lo pide. Intercepta `manifest-peek` para que los recientes de muestra
 * pinten sus módulos aunque los archivos no existan. Devuelve el escenario instalado, o null.
 */
export function instalarLobbyDeQa(): EscenarioLobby | null {
  const escenario = escenarioDeQa();
  if (!escenario || window.prosecnurApi) return null;
  const fetchOriginal = window.fetch.bind(window);
  const sidActual = async () => {
    const delQuery = new URL(window.location.href).searchParams.get("qaSid");
    if (delQuery) return delQuery;
    try {
      const res = await fetchOriginal("/api/system/bootstrap");
      const body = (await res.json()) as { sid?: unknown };
      return typeof body.sid === "string" && body.sid ? body.sid : null;
    } catch {
      return null;
    }
  };
  const { api } = crearApiSimulada(escenario, { sidActual });
  window.prosecnurApi = api as ProsecnurApi;
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/api/project/manifest-peek") && init?.body && typeof init.body === "string") {
      const { paths } = JSON.parse(init.body) as { paths: string[] };
      const items = paths.map(peekSimulado).filter(Boolean);
      return new Response(JSON.stringify({ items }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/api/health") && escenario !== "dentro") {
      try {
        return await fetchOriginal(input, init);
      } catch {
        return new Response(JSON.stringify({ prosecnur_version: "dev" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
    }
    return fetchOriginal(input, init);
  };
  return escenario;
}
