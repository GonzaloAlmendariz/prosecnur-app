// =============================================================================
// Tipos compartidos del feature project (.pulso)
// =============================================================================

export type RecentProject = {
  path: string;
  name: string;
  opened_at: string;
};

export type HfSavedToken = {
  id: string;
  name: string;
  hf_username: string;
  masked_token: string;
  requires_reauth: boolean;
  created_at: string | null;
  last_used_at: string | null;
};

export type HfSavedPublishRequest = {
  session_id: string;
  token_id: string;
  hf_username: string;
  space_name: string;
  private?: boolean;
};

export type HfSavedPublishResponse = {
  ok: true;
  repo_id: string;
  space_name: string;
  url: string;
  app_url: string;
  published_at: string;
  files_uploaded: number;
  total_bytes: number;
  project_size: number;
  uploaded: Array<{ path: string; size: number }>;
};

export type HfSavedDestination = {
  id: string;
  namespace: string;
  space_name: string;
  repo_id: string;
  app_url: string;
  label: string;
  module: string;
  audience: string;
  private: boolean;
  created_at: string | null;
  last_used_at: string | null;
};

// Varios proyectos abiertos a la vez (ADR 0154). Contrato congelado del IPC
// `window.prosecnurApi.projects`; lo implementa desktop/project-hosts.cjs.
export type EstadoProyectoAbierto = "abriendo" | "espera" | "preparando" | "listo" | "error";

export type ProyectoAbierto = {
  /** Estable mientras el proyecto esté abierto. */
  id: string;
  /** Ruta absoluta del .pulso. */
  path: string;
  /** project_name del manifest o, si falta, el nombre del archivo. */
  nombre: string;
  /** Color del isotipo declarado en la Ficha (lib/coloresDeProyecto.ts). */
  color: string;
  estado: EstadoProyectoAbierto;
  /** Puerto de su backend. */
  port: number;
  /** Sesión del proyecto en su backend. */
  sid: string | null;
  /** Es el backend que arrancó con la app. */
  alojaLobby: boolean;
  /** Epoch ms. */
  abiertoEn: number;
  warmup: {
    jobId: string | null;
    inicioMs: number | null;
    /** Progreso crudo de GET /api/jobs/<id>; lo interpreta el renderer. */
    progress: unknown | null;
    /** Resultado crudo cuando termina. */
    result: unknown | null;
    /** Apertura anterior tal como la devuelve POST /api/project/warmup; se lee con normalizarEstimacionWarmup. */
    estimacion: unknown | null;
  };
  error: string | null;
  /** El proyecto está abierto en su motor: se puede entrar aunque la preparación haya fallado. Ausente con un shell anterior. */
  motorActivo?: boolean;
  /** Regla 8 del ADR: la app entra sola al terminar de prepararse. */
  autoEntrar: boolean;
  /** Cambios sin guardar según la última lectura; `null` si no se sabe. Ausente con un shell anterior. */
  sinGuardar?: boolean | null;
  /** Se está guardando desde el selector o al cerrar. */
  guardando?: boolean;
};

export type ResultadoAperturaProyecto =
  | { ok: true; id: string }
  | { ok: false; code: "E_TOPE" | "E_CANCELADO" | "E_APERTURA"; message: string };

export type ProyectosAbiertosApi = {
  list: () => Promise<ProyectoAbierto[]>;
  onChange: (cb: (lista: ProyectoAbierto[]) => void) => () => void;
  open: (path?: string) => Promise<ResultadoAperturaProyecto>;
  create: () => Promise<ResultadoAperturaProyecto>;
  enter: (id: string) => Promise<void>;
  close: (id: string) => Promise<{ ok: boolean; cancelado?: boolean }>;
  /** Guarda el proyecto desde el selector. Opcional: un shell anterior no lo expone. */
  save?: (id: string) => Promise<{ ok: boolean; message?: string }>;
  /** El proyecto que aloja esta ventana, o null si está en el lobby. */
  current: () => Promise<ProyectoAbierto | null>;
  showLobby: () => Promise<void>;
  /** Relee nombre y color del proyecto tras cambiar la Ficha del estudio. */
  refresh?: (id: string) => Promise<{ ok: boolean }>;
  /** Último guardado y áreas con cambios de esta ventana: lo que el escritorio dice si el motor se detiene. */
  anotarGuardado?: (resumen: { guardadoEn: string; sinGuardar: boolean; cambios: string[] }) => Promise<{ ok: boolean }>;
  tope: number;
};

// API de window.prosecnurApi (expuesta vía desktop/preload.cjs). Si la app
// corre en navegador puro (sin Electron), `window.prosecnurApi` es
// `undefined` y la UI debe ofrecer fallbacks (input de texto para path).
export type ProsecnurApi = {
  openProjectDialog: (opts?: { defaultPath?: string }) => Promise<string | null>;
  saveProjectDialog: (defaultName: string, opts?: { defaultPath?: string }) => Promise<string | null>;
  saveEntregableDialog: (opts: {
    defaultName?: string;
    defaultPath?: string;
    filters?: Array<{ name: string; extensions: string[] }>;
  }) => Promise<string | null>;
  getRecentProjects: () => Promise<RecentProject[]>;
  getLaunchProject: () => Promise<string | null>;
  pushRecentProject: (path: string) => Promise<RecentProject[]>;
  removeRecentProject: (path: string) => Promise<RecentProject[]>;
  getHfSettings: () => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    persistence_status?: "available" | "unavailable";
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  publishDashboardWithSavedToken: (
    settings: HfSavedPublishRequest,
  ) => Promise<HfSavedPublishResponse>;
  rememberSuccessfulHfToken: (settings: {
    id?: string;
    token_id?: string;
    name: string;
    hf_username?: string;
    credential_username?: string;
    destination_namespace?: string;
    namespace?: string;
    repo_id?: string;
    app_url?: string;
    space_name?: string;
    module?: string;
    audience?: string;
    private?: boolean;
    hf_token: string;
  }) => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    persistence_status?: "available" | "unavailable";
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  checkHfToken: (settings: {
    id?: string;
    token_id?: string;
    hf_token?: string;
  }) => Promise<
    | {
        ok: true;
        status_code: number;
        name: string;
        org_count: number;
      }
    | {
        ok: false;
        status_code?: number;
        error: string;
      }
  >;
  forgetHfToken: (id?: string) => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  rememberHfDestination: (settings: {
    namespace?: string;
    destination_namespace?: string;
    hf_username?: string;
    space_name?: string;
    repo_id?: string;
    app_url?: string;
    label?: string;
    module?: string;
    audience?: string;
    private?: boolean;
  }) => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  saveHfDefaultNamespace: (namespace: string) => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  forgetHfDestination: (id?: string) => Promise<{
    hf_username: string;
    default_namespace: string;
    token_configured: boolean;
    encryption_available: boolean;
    saved_tokens: HfSavedToken[];
    recent_destinations: HfSavedDestination[];
  }>;
  onMenuCommand: (callback: (command: string) => void) => () => void;
  onAppCloseRequest?: (callback: () => void) => () => void;
  confirmAppClose?: () => Promise<boolean>;
  setAppCloseGuardReady?: (ready: boolean) => void;
  // Ajustes, Pantalla (desktop/preferencias.cjs). Opcional: un shell anterior no lo expone.
  tamanoInterfaz?: {
    leer: () => Promise<{ factor: number; guardado: number }>;
    fijar: (factor: number) => Promise<{ factor: number }>;
  };
  // Aviso del sistema al terminar una tarea larga (desktop/avisos.cjs). Opcional: un shell anterior no lo expone.
  avisos?: {
    leer: () => Promise<boolean>;
    fijar: (activos: boolean) => Promise<boolean>;
    tareaTerminada: (aviso: { tarea: string; estudio: string; ruta: string }) => Promise<boolean>;
    /** 0 a 1. Negativo: sin porcentaje. `null`: nada en curso. */
    avance: (valor: number | null) => Promise<void>;
    alAbrir: (callback: (ruta: string) => void) => () => void;
    alEntrar: (callback: (idDeProyecto: string) => void) => () => void;
  };
  // Descargas sin diálogo (ADR 0133, fase 3). Opcionales: un shell anterior no
  // las expone. Usar los envoltorios de `lib/escritorio.ts`.
  mostrarEnCarpeta?: (ruta: string) => Promise<{ ok: true } | { ok: false; motivo?: string }>;
  abrirArchivo?: (ruta: string) => Promise<{ ok: true } | { ok: false; motivo?: string }>;
  onDescargaTerminada?: (
    callback: (descarga: { estado: string; nombre: string; ruta: string }) => void,
  ) => () => void;
  // Varios proyectos abiertos (ADR 0154). Opcional: un shell anterior no lo expone y el
  // BootGate conserva el flujo de un solo proyecto.
  projects?: ProyectosAbiertosApi;
};

declare global {
  interface Window {
    prosecnurApi?: ProsecnurApi;
  }
}

export {};
