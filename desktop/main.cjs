const { app, BrowserWindow, Menu, dialog, ipcMain, shell, safeStorage, clipboard, Notification } = require("electron");
const { spawn } = require("node:child_process");
const { randomUUID, createHash } = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { createCloseGuard, createStdioMirror } = require("./lifecycle.cjs");
const { resolvePreviewRendererDir } = require("./preview-renderer.cjs");
const { createHfPublishBroker } = require("./hf-publish-broker.cjs");
const { crearHandlersEntregable, esMotivoPropio, instalarDescargas } = require("./descargas.cjs");
const { createProjectHosts } = require("./project-hosts.cjs");
const { crearPreferencias } = require("./preferencias.cjs");
const { entornoCarpetaPersonal } = require("./carpeta-r.cjs");
const { crearAvisos, recienListos } = require("./avisos.cjs");
const {
  buildContentSecurityPolicy,
  canPersistSecret,
  canReuseStoredSecret,
  createNavigationPolicy,
  isTrustedIpcEvent,
  resolveAuditLaunchConfig,
  writeJsonAtomically,
} = require("./security.cjs");

let stdoutMirror = null;
let stderrMirror = null;

// Handler global de excepciones — DEBE registrarse antes que cualquier otro
// require que pueda fallar (auto-updater.cjs, mac-bootstrap.cjs). Asi si algo
// crashea durante el bootstrap, el usuario ve un dialogo con el detalle del
// error y un boton "Copiar detalles" en lugar del dialogo default de Electron
// (que no permite seleccionar el texto). Ese texto lo puede pegar en un
// reporte de bug, mail al admin, etc.
function showFatalErrorDialog(err, source) {
  const stack = (err && err.stack) || (err && err.message) || String(err);
  const versionLine = (() => { try { return app.getVersion(); } catch (_) { return "unknown"; } })();
  const detail = [
    `Prosecnur ${versionLine}`,
    `Plataforma: ${process.platform} ${process.arch}`,
    `Origen: ${source}`,
    "",
    stack,
  ].join("\n");
  try {
    const choice = dialog.showMessageBoxSync({
      type: "error",
      title: "Prosecnur tuvo un problema",
      message: "Algo falló al iniciar Prosecnur.",
      detail,
      buttons: ["Copiar detalles", "Cerrar"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (choice === 0) {
      clipboard.writeText(detail);
    }
  } catch (dialogErr) {
    // Si dialog mismo fallo (muy temprano), al menos mandamos al stderr.
    if (stderrMirror) stderrMirror.write(`[prosecnur-fatal] ${detail}\n`);
  }
}

function handleFatalError(err, source) {
  showFatalErrorDialog(err, source);
  app.exit(1);
}

stdoutMirror = createStdioMirror(process.stdout, {
  onUnexpectedError: (err) => handleFatalError(err, "stdout.error")
});
stderrMirror = createStdioMirror(process.stderr, {
  onUnexpectedError: (err) => handleFatalError(err, "stderr.error")
});

process.on("uncaughtException", (err) => {
  handleFatalError(err, "uncaughtException");
});
process.on("unhandledRejection", (reason) => {
  handleFatalError(
    reason instanceof Error ? reason : new Error(String(reason)),
    "unhandledRejection"
  );
});

const { bootstrapMacRuntime } = require("./mac-bootstrap.cjs");

const APP_NAME = "Prosecnur";
// Isotipo canonico (branding/logo/prosecnur-appicon.svg exportado a PNG) para
// el icono del Dock/taskbar/ventana en dev y como fallback si el bundle
// empaquetado no trae su propio .icns/.ico. Sin esto, Electron cae a su atomo
// default en `electron .` y en la barra de tareas de Windows sin instalador.
const APP_ICON_PATH = path.join(__dirname, "assets", "icon.png");
const HOST = "127.0.0.1";
const ELECTRON_DEV = process.env.PROSECNUR_ELECTRON_DEV === "1";
const DEFAULT_VITE_URL = "http://localhost:5173";
const MIN_R_PORT = 1024;
const MAX_R_PORT = 49151;
const AUDIT_MANIFEST_PATH = process.env.PULSO_AUDIT_RUN_MANIFEST || "";
const DEFAULT_USER_DATA_DIR = app.getPath("userData");
const AUDIT_LAUNCH = resolveAuditLaunchConfig({
  manifestPath: AUDIT_MANIFEST_PATH,
  requestedUserDataDir: process.env.PROSECNUR_USER_DATA_DIR || "",
  defaultUserDataDir: DEFAULT_USER_DATA_DIR,
  cdpPort: process.env.PROSECNUR_SMOKE_CDP_PORT || "",
});
const AUDIT_USER_DATA_DIR = AUDIT_LAUNCH.userDataDir;
const ALLOW_MULTI_INSTANCE =
  process.env.PULSO_ALLOW_MULTI_INSTANCE === "true" ||
  process.env.PULSO_ALLOW_MULTI_INSTANCE === "1" ||
  AUDIT_LAUNCH.auditEnabled;

if (AUDIT_USER_DATA_DIR) {
  fs.mkdirSync(AUDIT_USER_DATA_DIR, { recursive: true, mode: 0o700 });
  fs.chmodSync(AUDIT_USER_DATA_DIR, 0o700);
  app.setPath("userData", AUDIT_USER_DATA_DIR);
}

if (AUDIT_LAUNCH.cdpPort) {
  app.commandLine.appendSwitch("remote-debugging-port", AUDIT_LAUNCH.cdpPort);
}

// Idioma de la ventana fijo en español del Perú, sea cual sea el del sistema. Los campos nativos de fecha y hora
// ("12/08/2026, 10:28 PM" en un Mac en inglés), el orden de `localeCompare` sin locale (la ñ va después de la n) y
// `Intl` sin locale salen así en el formato del estudio. Tiene que ir antes de `ready`.
app.commandLine.appendSwitch("lang", "es-PE");

// Token aleatorio por arranque. Lo pasamos al backend R vía env var
// PULSO_SHUTDOWN_TOKEN. El endpoint /api/system/shutdown exige el mismo
// token en el header X-Pulso-Shutdown-Token cuando la env var está
// seteada. Así cerramos el CSRF local: otra pestaña del navegador del
// usuario no puede tumbar el backend adivinando el puerto.
const SHUTDOWN_TOKEN = randomUUID();

function setupAutoUpdaterIfEnabled(options) {
  if (ELECTRON_DEV) return;
  const { setupAutoUpdater } = require("./auto-updater.cjs");
  setupAutoUpdater(options);
}

let mainWindow = null;
let preferenciasCache = null;
const preferencias = {
  leer: () => (preferenciasCache ??= crearPreferencias(app.getPath("userData"))).leer(),
  guardar: (cambios) => (preferenciasCache ??= crearPreferencias(app.getPath("userData"))).guardar(cambios),
};
const avisos = crearAvisos({ Notification, ventana: () => mainWindow, activos: () => preferencias.leer().avisosDelSistema });
let proyectosAntes = [];
let backend = null;
let backendStopping = false;
let backendPort = null;
// Un arranque puede ser disparado por la ventana inicial o por el botón
// "Reintentar". Compartimos la misma promesa para que ambos caminos nunca
// creen dos procesos R que compitan por el mismo puerto.
let backendStartPromise = null;
// Evita que dos exits cercanos del backend abran diálogos nativos superpuestos.
let backendErrorDialogOpen = false;
const closeGuard = createCloseGuard();
// Flag que marca cuando matamos el proceso adrede (por ej. durante
// reintentos por bind error) para que el watchdog del exit handler no
// muestre dialog de error en esos casos esperados.
let expectingBackendRestart = false;
// Stream a archivo de los logs del subproceso R. Se inicializa en
// app.whenReady (necesitamos app.getPath('logs')). Null si falló.
let logStream = null;
// Path a la carpeta de logs. Expuesto al menú y al dialog de errores
// para que el usuario pueda abrirla rápido cuando algo falla.
let logsDir = null;
let pendingLaunchProject = null;
let loadAuthorizedInternalDataUrl = null;
// Registro de proyectos abiertos (ADR 0154). Se crea en whenReady, antes de
// registrar los IPC; el backend del lobby es `backend`/`backendPort`.
let projectHosts = null;
// Cookie con la que el proxy de Vite enruta `/api` al backend del proyecto que
// muestra la ventana (sólo en desarrollo; ver frontend/vite.config.ts).
const DEV_BACKEND_COOKIE = "pulso_backend";

function pulsoArgFromArgv(argv = []) {
  const hit = argv.find((arg) => (
    arg && typeof arg === "string" && arg.toLowerCase().endsWith(".pulso")
  ));
  return hit ? path.resolve(hit) : null;
}

// Un .pulso que llega por asociación de archivo, segunda instancia o el menú
// "Abrir reciente" pasa por projects.open (ADR 0154). Si el backend del lobby
// aún no está arriba, queda pendiente y se abre al terminar el arranque.
function queueProjectOpen(filePath) {
  if (!filePath || !filePath.toLowerCase().endsWith(".pulso")) return;
  pendingLaunchProject = path.resolve(filePath);
  flushPendingLaunchProject();
}

function flushPendingLaunchProject() {
  if (!pendingLaunchProject || !projectHosts || !backendPort) return;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const filePath = pendingLaunchProject;
  pendingLaunchProject = null;
  void openProjectFromShell(filePath);
}

async function openProjectFromShell(filePath) {
  if (!projectHosts) return;
  const result = await projectHosts.open(filePath);
  if (!result.ok && result.code !== "E_CANCELADO" && mainWindow && !mainWindow.isDestroyed()) {
    await dialog.showMessageBox(mainWindow, {
      type: result.code === "E_TOPE" ? "info" : "error",
      title: APP_NAME,
      message: result.code === "E_TOPE" ? "No se puede abrir otro proyecto" : "No se pudo abrir el proyecto",
      detail: result.message,
      buttons: ["Aceptar"],
      noLink: true,
    });
  }
}

function initLogs() {
  try {
    logsDir = app.getPath("logs");
    fs.mkdirSync(logsDir, { recursive: true });
    logStream = fs.createWriteStream(
      path.join(logsDir, "prosecnur-r.log"),
      { flags: "a" }
    );
    logStream.write(
      `\n===== Prosecnur arrancó ${new Date().toISOString()} =====\n`
    );
  } catch (error) {
    stderrMirror.write(`[prosecnur-desktop] No pude abrir log file: ${error.message}\n`);
    logStream = null;
  }
}

function writeLog(line) {
  if (logStream) {
    try { logStream.write(line); } catch (_e) { /* noop */ }
  }
}

// ===========================================================================
// Recientes — persistidos en userData/recent-projects.json
// ===========================================================================
// Hasta 6 paths absolutos a archivos .pulso (llena la grilla 2 columnas x 3
// filas del StartModal). Se rotan al frente al usar (LRU). Se filtran los
// que ya no existen al leerlos. El frontend los muestra en el StartModal y
// en el submenú "Abrir reciente".

const RECENT_LIMIT = 12;

function recentProjectsPath() {
  return path.join(app.getPath("userData"), "recent-projects.json");
}

function readRecentProjects() {
  const p = recentProjectsPath();
  if (!fs.existsSync(p)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!Array.isArray(raw)) return [];
    // Filtrar los que ya no existan en disco — evita mostrar links muertos.
    return raw
      .filter((entry) => entry && typeof entry.path === "string" && fs.existsSync(entry.path))
      .slice(0, RECENT_LIMIT);
  } catch (_e) {
    return [];
  }
}

function writeRecentProjects(list) {
  try {
    writeJsonAtomically(recentProjectsPath(), list);
  } catch (e) {
    stderrMirror.write(`[prosecnur-desktop] No pude escribir recent-projects: ${e.message}\n`);
  }
}

function pushRecentProject(absPath) {
  if (!absPath || typeof absPath !== "string") return;
  const list = readRecentProjects();
  // Quitar duplicados (case-insensitive en mac, case-sensitive en linux —
  // por simplicidad usamos comparación exacta).
  const filtered = list.filter((e) => e.path !== absPath);
  filtered.unshift({
    path: absPath,
    name: path.basename(absPath, ".pulso"),
    opened_at: new Date().toISOString()
  });
  writeRecentProjects(filtered.slice(0, RECENT_LIMIT));
}

// Quita un .pulso de la lista de recientes. NO toca el archivo en disco —
// solo lo despublica del menú "Recientes" del StartModal.
function removeRecentProject(absPath) {
  if (!absPath || typeof absPath !== "string") return;
  const list = readRecentProjects();
  writeRecentProjects(list.filter((e) => e.path !== absPath));
}

// ===========================================================================
// Publicacion web — settings de Hugging Face en safeStorage
// ===========================================================================

function hfSettingsPath() {
  return path.join(app.getPath("userData"), "hf-settings.json");
}

function maskSecret(value) {
  const text = String(value || "");
  if (!text) return "";
  if (text.length <= 10) return "••••";
  return `${text.slice(0, 3)}••••${text.slice(-4)}`;
}

function secretFingerprint(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function normalizeSecretRecord(record) {
  if (record && typeof record === "object" && typeof record.value === "string") {
    return {
      encrypted: record.encrypted !== false,
      value: record.value
    };
  }
  if (typeof record === "string" && record) {
    return {
      encrypted: false,
      value: Buffer.from(record, "utf8").toString("base64")
    };
  }
  return { encrypted: true, value: "" };
}

function safeStoragePersistenceState() {
  let encryptionAvailable = false;
  let selectedBackend = "";
  try {
    encryptionAvailable = safeStorage.isEncryptionAvailable();
    if (
      process.platform === "linux" &&
      typeof safeStorage.getSelectedStorageBackend === "function"
    ) {
      selectedBackend = safeStorage.getSelectedStorageBackend();
    }
  } catch (_error) {
    encryptionAvailable = false;
  }
  return {
    encryptionAvailable,
    selectedBackend,
    canPersist: canPersistSecret({
      encryptionAvailable,
      platform: process.platform,
      selectedBackend,
    }),
  };
}

function encryptSecret(value) {
  const text = String(value || "");
  if (!text) return { encrypted: true, value: "" };
  if (!safeStoragePersistenceState().canPersist) return null;
  try {
    return {
      encrypted: true,
      value: safeStorage.encryptString(text).toString("base64")
    };
  } catch (_error) {
    return null;
  }
}

function decryptSecret(record) {
  if (!record || !record.value || record.encrypted === false) return "";
  if (!safeStoragePersistenceState().canPersist) return "";
  try {
    const buf = Buffer.from(record.value, "base64");
    return safeStorage.decryptString(buf);
  } catch (_e) {
    return "";
  }
}

const HF_TOKEN_CACHE = new Map();

function hfTokenCacheKey(entry = {}) {
  const secret = entry.hf_token || {};
  return [
    entry.token_fingerprint || "",
    secret.encrypted === false ? "plain" : "encrypted",
    secret.value || "",
  ].join(":");
}

function cacheHfToken(entry, token) {
  const id = String(entry?.id || "").trim();
  const value = String(token || "").trim();
  if (!id || !value) return;
  HF_TOKEN_CACHE.set(id, {
    key: hfTokenCacheKey(entry),
    token: value,
  });
}

function forgetCachedHfToken(id) {
  const key = String(id || "").trim();
  if (key) HF_TOKEN_CACHE.delete(key);
}

function retainCachedHfTokenIds(ids) {
  const keep = new Set(ids.map((id) => String(id || "").trim()).filter(Boolean));
  for (const id of HF_TOKEN_CACHE.keys()) {
    if (!keep.has(id)) HF_TOKEN_CACHE.delete(id);
  }
}

function cachedHfToken(entry) {
  const id = String(entry?.id || "").trim();
  const key = hfTokenCacheKey(entry);
  const cached = id ? HF_TOKEN_CACHE.get(id) : null;
  if (cached && cached.key === key && cached.token) return cached.token;
  const token = decryptSecret(entry?.hf_token);
  if (id && token) cacheHfToken(entry, token);
  else if (id) forgetCachedHfToken(id);
  return token;
}

function cachedHfTokenMatches(entry, token) {
  const id = String(entry?.id || "").trim();
  const cached = id ? HF_TOKEN_CACHE.get(id) : null;
  return Boolean(cached && cached.key === hfTokenCacheKey(entry) && cached.token === token);
}

function hfTokenMeta(entry) {
  return {
    id: entry.id,
    name: entry.name || entry.hf_username || "Token HF",
    hf_username: entry.hf_username || "",
    masked_token: entry.masked_token || "••••",
    requires_reauth: entry.hf_token?.encrypted === false,
    created_at: entry.created_at || null,
    last_used_at: entry.last_used_at || null
  };
}

function normalizeHfNamespace(value) {
  return String(value || "").trim();
}

function hfAppUrlForDestination(namespace, spaceName) {
  const ns = normalizeHfNamespace(namespace);
  const space = String(spaceName || "").trim();
  if (!ns || !space) return "";
  const appSlug = tolowerSafe(`${ns.replace(/[^A-Za-z0-9]+/g, "-")}-${space}`);
  return `https://${appSlug}.hf.space`;
}

function tolowerSafe(value) {
  return String(value || "").toLowerCase();
}

function normalizeHfDestinationEntry(entry = {}) {
  let namespace = normalizeHfNamespace(entry.namespace || entry.destination_namespace || entry.hf_username);
  let spaceName = String(entry.space_name || entry.spaceName || "").trim();
  const repoIdInput = String(entry.repo_id || entry.repoId || "").trim();
  if ((!namespace || !spaceName) && repoIdInput.includes("/")) {
    const parts = repoIdInput.split("/");
    namespace = namespace || normalizeHfNamespace(parts[0]);
    spaceName = spaceName || String(parts.slice(1).join("/")).trim();
  }
  const repoId = namespace && spaceName ? `${namespace}/${spaceName}` : repoIdInput;
  const appUrl = String(entry.app_url || entry.appUrl || "").trim() || hfAppUrlForDestination(namespace, spaceName);
  const id = typeof entry.id === "string" && entry.id ? entry.id : (repoId || namespace || randomUUID());
  return {
    id,
    namespace,
    space_name: spaceName,
    repo_id: repoId,
    app_url: appUrl,
    label: String(entry.label || entry.name || repoId || namespace || "Destino HF").trim(),
    module: String(entry.module || "").trim(),
    audience: String(entry.audience || "").trim(),
    private: Boolean(entry.private),
    created_at: entry.created_at || null,
    last_used_at: entry.last_used_at || null
  };
}

function hfDestinationMeta(entry) {
  return {
    id: entry.id,
    namespace: entry.namespace || "",
    space_name: entry.space_name || "",
    repo_id: entry.repo_id || "",
    app_url: entry.app_url || "",
    label: entry.label || entry.repo_id || entry.namespace || "Destino HF",
    module: entry.module || "",
    audience: entry.audience || "",
    private: Boolean(entry.private),
    created_at: entry.created_at || null,
    last_used_at: entry.last_used_at || null
  };
}

function normalizeHfTokenEntry(entry = {}) {
  const id = typeof entry.id === "string" && entry.id ? entry.id : randomUUID();
  const hfUsername = typeof entry.hf_username === "string" ? entry.hf_username : "";
  const name = typeof entry.name === "string" && entry.name ? entry.name : (hfUsername || "Token HF");
  const hfToken = normalizeSecretRecord(entry.hf_token || entry.token);
  const maskedToken = typeof entry.masked_token === "string" && entry.masked_token
    ? entry.masked_token
    : (typeof entry.maskedToken === "string" && entry.maskedToken ? entry.maskedToken : "••••");
  const fingerprint = typeof entry.token_fingerprint === "string" && entry.token_fingerprint
    ? entry.token_fingerprint
    : (typeof entry.tokenFingerprint === "string" ? entry.tokenFingerprint : "");
  return {
    id,
    name,
    hf_username: hfUsername,
    hf_token: hfToken,
    masked_token: maskedToken,
    token_fingerprint: fingerprint,
    created_at: entry.created_at || null,
    last_used_at: entry.last_used_at || null
  };
}

function readHfSettingsRaw() {
  const p = hfSettingsPath();
  if (!fs.existsSync(p)) {
    return {
      hf_username: "",
      default_namespace: "",
      destinations: [],
      tokens: []
    };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    const tokens = (Array.isArray(raw.tokens) ? raw.tokens : [])
      .map(normalizeHfTokenEntry)
      .filter((entry) => entry.hf_token.value);
    const destinations = (Array.isArray(raw.destinations) ? raw.destinations : [])
      .map(normalizeHfDestinationEntry)
      .filter((entry) => entry.namespace || entry.repo_id);
    let migrated = false;
    // Migracion del formato inicial: un unico token en hf_token.
    if (raw.hf_token && !tokens.length) {
      tokens.push(normalizeHfTokenEntry({
        id: randomUUID(),
        name: raw.hf_username || "Token HF",
        hf_username: raw.hf_username || "",
        hf_token: raw.hf_token,
        masked_token: raw.masked_token || "••••",
        token_fingerprint: raw.token_fingerprint || "",
        created_at: raw.updated_at || new Date().toISOString(),
        last_used_at: raw.updated_at || null
      }));
      migrated = true;
    }
    if (migrated) {
      writeHfSettingsRaw({
        hf_username: raw.hf_username || "",
        default_namespace: normalizeHfNamespace(raw.default_namespace || raw.destination_namespace),
        destinations,
        tokens,
        updated_at: raw.updated_at || new Date().toISOString()
      });
    }
    return {
      hf_username: typeof raw.hf_username === "string" ? raw.hf_username : "",
      default_namespace: normalizeHfNamespace(raw.default_namespace || raw.destination_namespace),
      destinations,
      tokens
    };
  } catch (_e) {
    return {
      hf_username: "",
      default_namespace: "",
      destinations: [],
      tokens: []
    };
  }
}

function writeHfSettingsRaw(raw) {
  writeJsonAtomically(hfSettingsPath(), raw);
}

function encryptionAvailableForSettings() {
  return safeStoragePersistenceState().canPersist;
}

function readHfSettings() {
  const raw = readHfSettingsRaw();
  const encryptionAvailable = encryptionAvailableForSettings();
  return {
    hf_username: raw.hf_username || "",
    default_namespace: raw.default_namespace || "",
    token_configured: raw.tokens.length > 0,
    encryption_available: encryptionAvailable,
    persistence_status: encryptionAvailable ? "available" : "unavailable",
    saved_tokens: raw.tokens.map(hfTokenMeta),
    recent_destinations: raw.destinations.map(hfDestinationMeta)
  };
}

function resolveSavedHfToken(id) {
  const raw = readHfSettingsRaw();
  const entry = raw.tokens.find((t) => t.id === id);
  return entry ? cachedHfToken(entry) : "";
}

function rememberSuccessfulHfToken(settings = {}) {
  const id = String(settings.id || settings.token_id || settings.tokenId || "").trim();
  const username = String(
    settings.credential_username ||
    settings.token_username ||
    settings.account_username ||
    settings.hf_account ||
    settings.hf_username ||
    ""
  ).trim();
  const token = String(settings.hf_token || "").trim();
  const destinationNamespace = normalizeHfNamespace(settings.destination_namespace || settings.namespace);
  const name = String(settings.name || username || destinationNamespace || "Token HF").trim();
  if (!token) return readHfSettings();
  const encryptedToken = encryptSecret(token);
  if (!encryptedToken) {
    return {
      ...readHfSettings(),
      persistence_status: "unavailable"
    };
  }
  const raw = readHfSettingsRaw();
  const now = new Date().toISOString();
  const fingerprint = secretFingerprint(token);
  const existing = raw.tokens.find((entry) => entry.id === id) ||
    raw.tokens.find((entry) => entry.hf_username === username && entry.token_fingerprint === fingerprint);
  let cachedEntry = null;
  if (existing) {
    const sameStoredToken = canReuseStoredSecret({
      storedSecret: existing.hf_token,
      fingerprintMatches:
        Boolean(existing.token_fingerprint) &&
        existing.token_fingerprint === fingerprint,
      cacheMatches: cachedHfTokenMatches(existing, token),
    });
    existing.name = name;
    existing.hf_username = username;
    if (!sameStoredToken) existing.hf_token = encryptedToken;
    existing.masked_token = maskSecret(token);
    existing.token_fingerprint = fingerprint;
    existing.created_at = existing.created_at || now;
    existing.last_used_at = now;
    raw.tokens = [
      existing,
      ...raw.tokens.filter((entry) => entry.id !== existing.id)
    ];
    cachedEntry = existing;
  } else {
    cachedEntry = {
      id: randomUUID(),
      name,
      hf_username: username,
      hf_token: encryptedToken,
      masked_token: maskSecret(token),
      token_fingerprint: fingerprint,
      created_at: now,
      last_used_at: now
    };
    raw.tokens.unshift(cachedEntry);
  }
  cacheHfToken(cachedEntry, token);
  raw.tokens = raw.tokens.slice(0, 10);
  retainCachedHfTokenIds(raw.tokens.map((entry) => entry.id));
  if (username) raw.hf_username = username;
  if (destinationNamespace || settings.repo_id || settings.space_name) {
    rememberHfDestination(settings, raw);
  }
  const payload = {
    hf_username: raw.hf_username,
    default_namespace: raw.default_namespace || "",
    destinations: raw.destinations || [],
    tokens: raw.tokens,
    updated_at: new Date().toISOString()
  };
  writeHfSettingsRaw(payload);
  return readHfSettings();
}

function rememberHfDestination(settings = {}, existingRaw = null) {
  const raw = existingRaw || readHfSettingsRaw();
  const now = new Date().toISOString();
  const destination = normalizeHfDestinationEntry({
    namespace: settings.destination_namespace || settings.namespace || settings.hf_username,
    space_name: settings.space_name,
    repo_id: settings.repo_id,
    app_url: settings.app_url,
    label: settings.label || settings.name,
    module: settings.module,
    audience: settings.audience,
    private: settings.private,
    created_at: now,
    last_used_at: now
  });
  if (!destination.namespace && !destination.repo_id) {
    return existingRaw ? raw : readHfSettings();
  }
  const existing = raw.destinations.find((entry) => (
    (destination.repo_id && entry.repo_id === destination.repo_id) ||
    (destination.namespace && destination.space_name &&
      entry.namespace === destination.namespace && entry.space_name === destination.space_name)
  ));
  if (existing) {
    Object.assign(existing, {
      namespace: destination.namespace || existing.namespace,
      space_name: destination.space_name || existing.space_name,
      repo_id: destination.repo_id || existing.repo_id,
      app_url: destination.app_url || existing.app_url,
      label: destination.label || existing.label,
      module: destination.module || existing.module,
      audience: destination.audience || existing.audience,
      private: destination.private,
      created_at: existing.created_at || now,
      last_used_at: now
    });
    raw.destinations = [
      existing,
      ...raw.destinations.filter((entry) => entry.id !== existing.id)
    ];
  } else {
    raw.destinations.unshift(destination);
  }
  raw.destinations = raw.destinations.slice(0, 20);
  if (destination.namespace) raw.default_namespace = destination.namespace;
  if (!existingRaw) {
    writeHfSettingsRaw({
      hf_username: raw.hf_username || "",
      default_namespace: raw.default_namespace || "",
      destinations: raw.destinations,
      tokens: raw.tokens,
      updated_at: now
    });
  }
  return existingRaw ? raw : readHfSettings();
}

function saveHfDefaultNamespace(settings = {}) {
  const namespace = normalizeHfNamespace(settings.namespace || settings.destination_namespace || settings.hf_username);
  const raw = readHfSettingsRaw();
  raw.default_namespace = namespace;
  writeHfSettingsRaw({
    hf_username: raw.hf_username || "",
    default_namespace: raw.default_namespace || "",
    destinations: raw.destinations,
    tokens: raw.tokens,
    updated_at: new Date().toISOString()
  });
  return readHfSettings();
}

function recordSavedHfPublishSuccess(settings = {}, result = {}) {
  const tokenId = String(settings.token_id || "").trim();
  const raw = readHfSettingsRaw();
  const tokenEntry = raw.tokens.find((entry) => entry.id === tokenId);
  if (tokenEntry) tokenEntry.last_used_at = new Date().toISOString();

  rememberHfDestination({
    destination_namespace: settings.hf_username,
    space_name: settings.space_name,
    repo_id: result.repo_id,
    app_url: result.app_url,
    module: "dashboard",
    private: settings.private,
  }, raw);
  writeHfSettingsRaw({
    hf_username: raw.hf_username || "",
    default_namespace: raw.default_namespace || "",
    destinations: raw.destinations || [],
    tokens: raw.tokens || [],
    updated_at: new Date().toISOString(),
  });
}

function requestHfJson(pathname, token) {
  return new Promise((resolve) => {
    const req = https.request({
      hostname: "huggingface.co",
      path: pathname,
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": `${APP_NAME}/desktop`,
      },
      timeout: 15000,
    }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        let parsed = {};
        try { parsed = body ? JSON.parse(body) : {}; } catch (_e) { parsed = {}; }
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status_code: res.statusCode || 0,
          body: parsed,
        });
      });
    });
    req.on("timeout", () => {
      req.destroy(new Error("Timeout al contactar Hugging Face."));
    });
    req.on("error", (error) => {
      resolve({ ok: false, status_code: 0, error: error.message, body: {} });
    });
    req.end();
  });
}

async function checkHfToken(settings = {}) {
  const id = String(settings.id || settings.token_id || settings.tokenId || "").trim();
  const explicitToken = String(settings.hf_token || "").trim();
  let token = explicitToken;
  if (!token && id) {
    token = String(resolveSavedHfToken(id) || "").trim();
  }
  if (!token) {
    return { ok: false, status_code: 0, error: "Pega un token HF o selecciona uno guardado." };
  }
  const result = await requestHfJson("/api/whoami-v2", token);
  if (!result.ok) {
    const error = result.error || result.body?.error || result.body?.message || "Hugging Face no aceptó el token.";
    return { ok: false, status_code: result.status_code, error: String(error) };
  }
  const body = result.body || {};
  const name = body.name || body.fullname || body.email || "";
  const orgs = Array.isArray(body.orgs) ? body.orgs.length : 0;
  return {
    ok: true,
    status_code: result.status_code,
    name: String(name || ""),
    org_count: orgs,
  };
}

function forgetHfToken(settings = {}) {
  const id = String(settings.id || settings.token_id || settings.tokenId || "").trim();
  const raw = readHfSettingsRaw();
  if (id) forgetCachedHfToken(id);
  else HF_TOKEN_CACHE.clear();
  raw.tokens = id ? raw.tokens.filter((entry) => entry.id !== id) : [];
  const first = raw.tokens[0];
  writeHfSettingsRaw({
    hf_username: first?.hf_username || raw.hf_username || "",
    default_namespace: raw.default_namespace || "",
    destinations: raw.destinations || [],
    tokens: raw.tokens,
    updated_at: new Date().toISOString()
  });
  return readHfSettings();
}

function forgetHfDestination(settings = {}) {
  const id = String(settings.id || "").trim();
  const raw = readHfSettingsRaw();
  raw.destinations = id ? raw.destinations.filter((entry) => entry.id !== id) : [];
  if (!raw.destinations.some((entry) => entry.namespace === raw.default_namespace)) {
    raw.default_namespace = raw.destinations[0]?.namespace || raw.default_namespace || "";
  }
  writeHfSettingsRaw({
    hf_username: raw.hf_username || "",
    default_namespace: raw.default_namespace || "",
    destinations: raw.destinations,
    tokens: raw.tokens,
    updated_at: new Date().toISOString()
  });
  return readHfSettings();
}

// ===========================================================================
// IPC handlers — invocados desde preload.cjs
// ===========================================================================

function registerIpcHandlers() {
  const trustedHandle = (channel, listener) => {
    ipcMain.handle(channel, (event, ...args) => {
      if (!isTrustedIpcEvent(event, { mainWindow, rendererOrigins: rendererOrigins() })) {
        throw new Error("E_UNTRUSTED_IPC");
      }
      return listener(event, ...args);
    });
  };
  const trustedOn = (channel, listener) => {
    ipcMain.on(channel, (event, ...args) => {
      if (!isTrustedIpcEvent(event, { mainWindow, rendererOrigins: rendererOrigins() })) {
        writeLog(`[ipc] invocación rechazada: ${channel}\n`);
        return;
      }
      listener(event, ...args);
    });
  };

  function dialogDefaultPath(args = {}, fallbackDir = app.getPath("documents"), filename = "") {
    const raw = args.defaultPath && typeof args.defaultPath === "string"
      ? args.defaultPath
      : fallbackDir;
    const base = raw && path.extname(raw) ? path.dirname(raw) : raw;
    return filename ? path.join(base || fallbackDir, filename) : (base || fallbackDir);
  }

  trustedHandle("project:openDialog", async (_event, args = {}) => {
    const result = await dialog.showOpenDialog(mainWindow || undefined, {
      title: "Abrir proyecto Prosecnur",
      defaultPath: dialogDefaultPath(args),
      filters: [
        { name: "Proyecto Prosecnur", extensions: ["pulso"] },
        { name: "Todos", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths[0];
  });

  trustedHandle("project:saveDialog", async (_event, args) => {
    const defaultName = (args && args.defaultName) || "MiProyecto";
    const filename = defaultName.endsWith(".pulso") ? defaultName : `${defaultName}.pulso`;
    const defaultPath = dialogDefaultPath(args || {}, app.getPath("documents"), filename);
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: "Guardar proyecto Prosecnur",
      defaultPath,
      filters: [{ name: "Proyecto Prosecnur", extensions: ["pulso"] }]
    });
    if (result.canceled || !result.filePath) return null;
    return result.filePath;
  });

  trustedHandle("project:saveEntregableDialog", async (_event, args = {}) => {
    const defaultName = args.defaultName || "entregable";
    const filters = args.filters || [{ name: "Todos", extensions: ["*"] }];
    const defaultPath = args.defaultPath || dialogDefaultPath(args, app.getPath("documents"), defaultName);
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: "Guardar entregable",
      defaultPath,
      filters
    });
    if (result.canceled || !result.filePath) return null;
    return result.filePath;
  });

  trustedHandle("project:getRecent", () => readRecentProjects());

  // ADR 0154: el .pulso de lanzamiento lo abre el proceso principal con
  // projects.open y aparece en projects.list(); el renderer ya no lo abre por
  // su cuenta, así que aquí siempre se devuelve null.
  trustedHandle("project:getLaunchProject", () => {
    flushPendingLaunchProject();
    return null;
  });

  // ----- Proyectos abiertos (ADR 0154) --------------------------------------
  const projectIdFrom = (args) => (
    args && typeof args === "object" && typeof args.id === "string" && args.id.length <= 200
      ? args.id
      : ""
  );

  trustedHandle("projects:list", () => projectHosts.list());

  trustedHandle("projects:open", (_event, args = {}) => {
    const raw = args && typeof args === "object" ? args.path : undefined;
    if (raw === undefined || raw === null || raw === "") return projectHosts.open();
    if (
      typeof raw !== "string" ||
      raw.length > 4096 ||
      raw.includes("\0") ||
      !path.isAbsolute(raw) ||
      !raw.toLowerCase().endsWith(".pulso")
    ) {
      return { ok: false, code: "E_APERTURA", message: "La ruta no es un proyecto .pulso válido." };
    }
    return projectHosts.open(raw);
  });

  trustedHandle("projects:create", () => projectHosts.create());

  trustedHandle("projects:enter", async (_event, args) => {
    await projectHosts.enter(projectIdFrom(args));
  });

  trustedHandle("projects:close", (_event, args) => projectHosts.close(projectIdFrom(args)));

  trustedHandle("projects:save", (_event, args) => projectHosts.save(projectIdFrom(args)));

  trustedHandle("projects:current", () => projectHosts.current());

  trustedHandle("projects:refresh", (_event, args) => projectHosts.refresh(projectIdFrom(args)));

  trustedHandle("projects:anotarGuardado", (_event, resumen) => projectHosts.anotarGuardado(resumen));

  trustedHandle("projects:showLobby", async () => {
    await projectHosts.showLobby();
  });

  trustedHandle("project:pushRecent", (_event, args = {}) => {
    if (args.path) pushRecentProject(args.path);
    return readRecentProjects();
  });

  trustedHandle("project:removeRecent", (_event, args = {}) => {
    if (args.path) removeRecentProject(args.path);
    return readRecentProjects();
  });

  // Ajustes, Pantalla: tamaño de la interfaz. Vive en userData y no en el localStorage del puerto, para que valga
  // en el lobby y en todos los proyectos (preferencias.cjs).
  trustedHandle("ventana:tamano", (event) => ({
    factor: event.sender.getZoomFactor(),
    guardado: preferencias.leer().tamanoInterfaz,
  }));
  trustedHandle("ventana:fijarTamano", (event, args = {}) => {
    const { tamanoInterfaz } = preferencias.guardar({ tamanoInterfaz: args.factor });
    event.sender.setZoomFactor(tamanoInterfaz);
    return { factor: tamanoInterfaz };
  });

  // Ajustes, Pantalla: aviso del sistema al terminar una tarea larga (avisos.cjs).
  trustedHandle("avisos:leer", () => preferencias.leer().avisosDelSistema);
  trustedHandle("avisos:fijar", (_event, args = {}) => preferencias.guardar({ avisosDelSistema: args.activos === true }).avisosDelSistema);
  trustedHandle("avisos:tareaTerminada", (_event, args = {}) => avisos.tareaTerminada(args));
  trustedHandle("avisos:avance", (_event, args = {}) => avisos.avance(args.valor));

  trustedHandle("hf:getSettings", () => readHfSettings());

  trustedHandle("hf:rememberSuccessfulToken", (_event, args = {}) => rememberSuccessfulHfToken(args));

  trustedHandle("hf:checkToken", (_event, args = {}) => checkHfToken(args));

  trustedHandle("hf:forgetToken", (_event, args = {}) => forgetHfToken(args));

  trustedHandle("hf:rememberDestination", (_event, args = {}) => rememberHfDestination(args));

  trustedHandle("hf:saveDefaultNamespace", (_event, args = {}) => saveHfDefaultNamespace(args));

  trustedHandle("hf:forgetDestination", (_event, args = {}) => forgetHfDestination(args));

  trustedHandle("hf:publishDashboard", async (_event, args = {}) => {
    const destination = `${String(args.hf_username || "").trim()}/${String(args.space_name || "").trim()}`;
    const confirmation = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Confirmar publicación externa",
      message: `Publicar el dashboard en ${destination}`,
      detail: "La credencial guardada permanecerá en este equipo, pero los archivos del dashboard se enviarán a Hugging Face.",
      buttons: ["Publicar", "Cancelar"],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    if (confirmation.response !== 0) {
      throw new Error("Publicación cancelada.");
    }
    const broker = createHfPublishBroker({
      // El dashboard vive en el backend del proyecto que muestra la ventana.
      getBackendPort: () => currentBackendPort(),
      resolveSavedToken: async (id) => resolveSavedHfToken(id),
      fetch: globalThis.fetch,
      logger: {
        warn: (eventName, detail) => {
          writeLog(`[hf-broker] ${eventName} ${JSON.stringify(detail)}\n`);
        },
      },
    });
    const result = await broker.publish(args);
    recordSavedHfPublishSuccess(args, result);
    return result;
  });

  trustedOn("app:closeGuardReady", (_event, ready) => {
    closeGuard.setRendererReady(ready);
  });

  trustedHandle("app:confirmClose", async () => {
    closeGuard.confirmClose();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
      return true;
    }
    app.quit();
    return true;
  });

  // «Mostrar en la carpeta» y «Abrir» de un entregable (ADR 0133, fase 3). La
  // ruta llega del renderer: descargas.cjs la valida (absoluta, sin `..`,
  // archivo real con extensión de entregable, dentro de Descargas o de
  // `<proyecto>/Entregables`) antes de tocar `shell`. El rechazo se registra
  // sin la ruta.
  const entregables = crearHandlersEntregable({
    shell,
    downloadsDir: () => app.getPath("downloads"),
  });
  const rutaDelPayload = (args) =>
    args && typeof args === "object" && typeof args.ruta === "string" ? args.ruta : undefined;
  const registrarRechazo = (canal, resultado) => {
    if (resultado && resultado.ok === false) {
      const motivo = esMotivoPropio(resultado.motivo) ? resultado.motivo : "error del sistema";
      writeLog(`[entregable] ${canal} rechazado: ${motivo}\n`);
    }
    return resultado;
  };

  trustedHandle("entregable:mostrarEnCarpeta", (_event, args) =>
    registrarRechazo("mostrarEnCarpeta", entregables.mostrarEnCarpeta(rutaDelPayload(args))));

  trustedHandle("entregable:abrir", async (_event, args) =>
    registrarRechazo("abrir", await entregables.abrir(rutaDelPayload(args))));
}

// Helper para enviar comandos del menú al renderer. Se usa desde
// `createMenu` cuando el user clickea Archivo → Nuevo / Abrir / Guardar.
function sendMenuCommand(command) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("menu:command", command);
  }
}

function requestAppCloseFromRenderer() {
  const hasWindow = Boolean(mainWindow && !mainWindow.isDestroyed());
  closeGuard.requestClose({
    hasWindow,
    sendCloseRequest: () => mainWindow.webContents.send("app:close-request"),
    quit: () => app.quit()
  });
}

// Construye el submenú "Abrir reciente" del menú Archivo. Si no hay
// recientes, queda con un placeholder "(vacío)" deshabilitado.
function buildRecentSubmenu() {
  const list = readRecentProjects();
  if (!list.length) {
    return [{ label: "(vacío)", enabled: false }];
  }
  return list.map((entry) => ({
    label: `${entry.name}  —  ${entry.path}`,
    click: () => {
      void openProjectFromShell(entry.path);
    }
  }));
}

function appRoot() {
  if (process.env.PULSO_APP_ROOT) return process.env.PULSO_APP_ROOT;
  // En .app empaquetado por electron-builder los Internals viven junto al
  // app/ dentro de Contents/Resources/. process.resourcesPath apunta ahi.
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "Internals");
  }
  // Dev: __dirname = <repo>/desktop, queremos <repo>.
  return path.resolve(__dirname, "..");
}

function firstExistingPath(candidates) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch (_error) {
      // Ignore unreadable candidates; they are optional discovery paths.
    }
  }
  return "";
}

function configurePptxPreviewRenderer(root) {
  // LibreOffice empaquetado (decisión de Gonzalo, 2026-10-09): el backend lo recibe por ruta, no por el cwd.
  const rendererDir = resolvePreviewRendererDir(root, process.env, fs.existsSync);
  if (rendererDir && !process.env.PROSECNUR_PREVIEW_RENDERER_DIR) {
    process.env.PROSECNUR_PREVIEW_RENDERER_DIR = rendererDir;
  }
  const moduleRel = path.join("@oai", "artifact-tool", "dist", "artifact_tool.mjs");
  const artifactModule = firstExistingPath([
    process.env.PROSECNUR_ARTIFACT_TOOL_MODULE,
    path.join(root, "node_modules", moduleRel),
    path.join(root, "desktop", "node_modules", moduleRel),
    path.join(root, "frontend", "node_modules", moduleRel),
    path.join(__dirname, "node_modules", moduleRel),
    path.join(os.homedir(), ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies", "node", "node_modules", moduleRel)
  ]);

  if (artifactModule && !process.env.PROSECNUR_ARTIFACT_TOOL_MODULE) {
    process.env.PROSECNUR_ARTIFACT_TOOL_MODULE = artifactModule;
  }
  if (artifactModule && !process.env.PROSECNUR_ENABLE_ARTIFACT_RENDERER) {
    process.env.PROSECNUR_ENABLE_ARTIFACT_RENDERER = "1";
  }

  // Electron can run as Node for a specific child process when
  // ELECTRON_RUN_AS_NODE is set for that spawn. Do not set it globally here:
  // if it leaks into Chromium helper processes, Electron may crash with
  // "bad option" for renderer flags.
  if (artifactModule && !process.env.PROSECNUR_NODE) {
    process.env.PROSECNUR_NODE = process.execPath;
    process.env.PROSECNUR_NODE_RUN_AS_NODE = "1";
  }

  writeLog(
    `[pptx-preview] artifact-tool=${artifactModule || "not-found"}; ` +
    `node=${process.env.PROSECNUR_NODE || "system"}; libreoffice=${rendererDir || "not-bundled"}; desktop_automation=false\n`
  );
}

function htmlPage(title, body) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    :root {
      color-scheme: light;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #17212f;
      background: #f3f5f9;
    }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
    }
    main {
      width: min(520px, calc(100vw - 48px));
      padding: 28px;
      border: 1px solid #e2e7f0;
      border-radius: 8px;
      background: #ffffff;
      box-shadow: 0 18px 55px rgba(45, 38, 24, 0.12);
    }
    h1 {
      margin: 0 0 10px;
      font-size: 22px;
      line-height: 1.2;
    }
    p {
      margin: 0;
      color: #474f5b;
      line-height: 1.5;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.92em;
      color: #17212f;
    }
  </style>
</head>
<body>
  <main>${body}</main>
</body>
</html>`;
}

// Intervalo que actualiza el mensaje de loading cada pocos segundos.
// Lo usamos para cambiar el texto según cuánto tarda el arranque y así
// darle feedback al usuario cuando el primer boot con paquetes R
// nuevos se demora 30-60s. Se limpia cuando el renderer carga la
// app real o cuando pasamos a error.
let loadingInterval = null;
let loadingStartedAt = 0;

// Mensajes progresivos. Se eligen según los segundos transcurridos.
// El primer arranque con paquetes R puede tardar 30-60s sin que haya
// nada roto; el texto acompaña esa realidad en vez de angustiar.
function loadingMessageFor(elapsedMs) {
  const s = Math.floor(elapsedMs / 1000);
  if (s < 5)  return { title: "Abriendo Prosecnur", hint: "Estamos iniciando el motor local de R." };
  if (s < 15) return { title: "Abriendo Prosecnur", hint: `Cargando paquetes del motor R. (${s}s)` };
  if (s < 30) return { title: "Abriendo Prosecnur", hint: `Aún cargando. La primera vez puede tardar. (${s}s)` };
  if (s < 60) return { title: "Abriendo Prosecnur", hint: `El primer arranque con paquetes nuevos toma ~1 min. Seguimos. (${s}s)` };
  return { title: "Abriendo Prosecnur", hint: `Está tardando más de lo esperado (${s}s). Si no responde en unos minutos, revisa el menú Ayuda → Abrir la carpeta de registros.` };
}

function renderLoadingPage(elapsedMs) {
  const { title, hint } = loadingMessageFor(elapsedMs);
  const body = `
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(hint)}</p>
  `;
  if (mainWindow && !mainWindow.isDestroyed()) {
    const url = `data:text/html;charset=utf-8,${encodeURIComponent(htmlPage(APP_NAME, body))}`;
    const load = loadAuthorizedInternalDataUrl || ((value) => mainWindow.loadURL(value));
    void load(url).catch((error) => {
      writeLog(`[renderer] no pude mostrar loading interno: ${error.message}\n`);
    });
  }
}

function showLoading() {
  closeGuard.invalidateRenderer();
  stopLoadingUpdates();
  loadingStartedAt = Date.now();
  renderLoadingPage(0);
  // Update del texto cada 5s. No usamos 1s para no refrescar el DOM
  // constantemente (cada loadURL reemplaza la página entera — es caro
  // si lo hacemos cada segundo).
  loadingInterval = setInterval(() => {
    renderLoadingPage(Date.now() - loadingStartedAt);
  }, 5000);
}

function stopLoadingUpdates() {
  if (loadingInterval) {
    clearInterval(loadingInterval);
    loadingInterval = null;
  }
  loadingStartedAt = 0;
}

function showError(message) {
  closeGuard.invalidateRenderer();
  const body = `
    <h1>No se pudo abrir Prosecnur</h1>
    <p>${escapeHtml(message)}</p>
  `;
  const url = `data:text/html;charset=utf-8,${encodeURIComponent(htmlPage(APP_NAME, body))}`;
  const load = loadAuthorizedInternalDataUrl || ((value) => mainWindow.loadURL(value));
  void load(url).catch((error) => {
    writeLog(`[renderer] no pude mostrar error interno: ${error.message}\n`);
  });
}

// El motor del selector no aloja proyectos: los abiertos siguen en los suyos.
function proyectosEnPie() {
  const nombres = projectHosts
    ? projectHosts.list().filter((p) => p.estado === "listo" || p.estado === "preparando").map((p) => p.nombre)
    : [];
  if (!nombres.length) return "";
  return `${nombres.length === 1 ? "Sigue abierto" : "Siguen abiertos"}: ${nombres.join(", ")}.`;
}

// Dialog nativo con botones Reintentar / Ver registros / Salir. Reemplaza
// al showError estático cuando R crashea después del arranque o cuando
// el startup falla de verdad (después de los reintentos por bind).
// Recursivo: "Ver registros" abre la carpeta y vuelve al dialog para que el
// usuario decida qué hacer.
async function showBackendError(message, { alArrancar = false } = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (backendErrorDialogOpen) return;

  backendErrorDialogOpen = true;
  try {
    let currentMessage = message;
    let sinArrancar = alArrancar;
    while (mainWindow && !mainWindow.isDestroyed()) {
      showError(currentMessage);
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: "error",
        title: APP_NAME,
        message: sinArrancar ? "No arrancó el motor de R" : "Se detuvo el selector de proyectos",
        detail: [currentMessage, proyectosEnPie()].filter(Boolean).join("\n\n"),
        buttons: ["Reintentar", "Ver registros", "Salir"],
        defaultId: 0,
        cancelId: 2
      });
      if (response === 0) {
        // Reintentar: asegurar backend muerto, mostrar loading, rearrancar.
        if (backend) {
          backendStopping = true;
          try { backend.kill(); } catch (_e) { /* noop */ }
          backend = null;
          backendStopping = false;
        }
        showLoading();
        try {
          const port = await startBackend();
          await loadRenderer(port);
          flushPendingLaunchProject();
          return;
        } catch (error) {
          currentMessage = error.message || String(error);
          sinArrancar = true;
        }
      } else if (response === 1) {
        if (logsDir) {
          shell.openPath(logsDir);
        }
      } else {
        app.quit();
        return;
      }
    }
  } finally {
    backendErrorDialogOpen = false;
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function canUsePort(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(false));
    server.listen(port, HOST, () => server.close(() => resolve(true)));
  });
}

async function findFreePort() {
  const preferred = [8787, 8788, 8789, 8790, 8791, 8792, 8793, 8794, 8795, 8796, 8797, 8798, 8799];
  for (const port of preferred) {
    if (await canUsePort(port)) return port;
  }

  for (let i = 0; i < 80; i += 1) {
    const port = Math.floor(MIN_R_PORT + Math.random() * (MAX_R_PORT - MIN_R_PORT + 1));
    if (await canUsePort(port)) return port;
  }

  throw new Error(`No se encontró un puerto libre entre ${MIN_R_PORT} y ${MAX_R_PORT}.`);
}

function healthUrl(port) {
  return `http://${HOST}:${port}/api/system/health`;
}

function appUrl(port) {
  const version = encodeURIComponent(app.getVersion());
  return `http://${HOST}:${port}/?appVersion=${version}`;
}

function isLoopbackHostname(hostname) {
  const normalized = String(hostname || "").toLowerCase();
  return normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]";
}

function devRendererUrlObject() {
  const raw = process.env.PROSECNUR_VITE_URL || DEFAULT_VITE_URL;
  let url;
  try {
    url = new URL(raw);
  } catch (_error) {
    throw new Error(`PROSECNUR_VITE_URL invalida: ${raw}`);
  }
  if (url.protocol !== "http:") {
    throw new Error(`PROSECNUR_VITE_URL debe usar http:// en desarrollo: ${raw}`);
  }
  if (!isLoopbackHostname(url.hostname)) {
    throw new Error(`PROSECNUR_VITE_URL debe apuntar a localhost/127.0.0.1: ${raw}`);
  }
  return url;
}

function rendererUrl(port) {
  if (!ELECTRON_DEV) return appUrl(port);
  const url = devRendererUrlObject();
  url.searchParams.set("appVersion", app.getVersion());
  return url.toString();
}

// Orígenes permitidos para IPC, navegación y CSP: el backend del lobby, el de
// cada proyecto abierto y, en desarrollo, Vite. Nada más.
function rendererOrigins() {
  const origins = new Set();
  if (backendPort) origins.add(`http://${HOST}:${backendPort}`);
  if (projectHosts) {
    for (const port of projectHosts.ports()) {
      if (Number.isInteger(port) && port >= MIN_R_PORT && port <= 65535) {
        origins.add(`http://${HOST}:${port}`);
      }
    }
  }
  if (ELECTRON_DEV) origins.add(devRendererUrlObject().origin);
  return Array.from(origins);
}

// Puerto del backend que atiende a la ventana: el del proyecto que muestra o,
// en el lobby, el que arrancó con la app.
function currentBackendPort() {
  const current = projectHosts ? projectHosts.current() : null;
  return current ? current.port : backendPort;
}

async function clearRendererCaches() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const { session } = mainWindow.webContents;
  try {
    await session.clearCache();
    await session.clearStorageData({
      storages: ["cachestorage", "serviceworkers"]
    });
  } catch (error) {
    writeLog(`[prosecnur-desktop] No pude limpiar cache del renderer: ${error.message}\n`);
  }
}

function requestJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const { timeout = 5000, ...requestOptions } = options;
    const req = http.request(url, requestOptions, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(timeout, () => {
      req.destroy(new Error(`Timeout llamando ${url}`));
    });
    req.end();
  });
}

// Llamada JSON a un backend local para el registro de proyectos. Resuelve con
// { status, headers, body } para cualquier código HTTP y rechaza sólo si no hay
// conexión. El sid viaja en X-Pulso-Session; nunca se escribe en el log.
function requestBackend(port, { method = "GET", path: urlPath, sid = null, body, timeout = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!Number.isInteger(port) || port < MIN_R_PORT || port > 65535) {
      reject(new Error("Puerto de backend inválido."));
      return;
    }
    const payload = body === undefined ? null : JSON.stringify(body);
    const headers = { Accept: "application/json" };
    if (payload !== null) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(payload);
    }
    if (sid) headers["X-Pulso-Session"] = sid;
    const req = http.request({ host: HOST, port, path: urlPath, method, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        let parsed = null;
        try { parsed = data ? JSON.parse(data) : null; } catch (_error) { parsed = null; }
        resolve({ status: res.statusCode || 0, headers: res.headers, body: parsed });
      });
    });
    req.on("error", reject);
    req.setTimeout(timeout, () => {
      req.destroy(new Error(`El motor local no respondió a tiempo (${urlPath}).`));
    });
    if (payload !== null) req.write(payload);
    req.end();
  });
}

// 90s porque el primer arranque con paquetes R recién instalados
// puede tardar 30-60s solo en cargar namespaces (readxl, dplyr, plumber,
// callr, haven, etc.). 45s era insuficiente en equipos lentos o tras
// actualizar R. El mensaje progresivo del loading acompaña esa espera.
async function waitForBackend(port, timeoutMs = 90000) {
  const startedAt = Date.now();
  let lastError = null;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      await requestJson(healthUrl(port), { method: "GET", timeout: 1200 });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  throw new Error(`El backend no respondió a tiempo. Último error: ${lastError ? lastError.message : "sin respuesta"}`);
}

async function waitForDevRenderer(timeoutMs = 30000) {
  if (!ELECTRON_DEV) return;
  const url = devRendererUrlObject().toString();
  const startedAt = Date.now();
  let lastError = null;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      await requestJson(url, { method: "GET", timeout: 1200 });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  throw new Error(
    `Vite no respondió en ${url}. Abre o espera el servidor Vite antes de usar PROSECNUR_ELECTRON_DEV=1. ` +
    `Último error: ${lastError ? lastError.message : "sin respuesta"}`
  );
}

// En desarrollo la ventana siempre está en el origen de Vite; el proyecto que
// muestra se elige con la cookie que lee el proxy de `/api`. Sin cookie, el
// proxy va al backend del lobby.
async function setDevBackendCookie(port) {
  if (!ELECTRON_DEV || !mainWindow || mainWindow.isDestroyed()) return;
  const origin = devRendererUrlObject().origin;
  const { cookies } = mainWindow.webContents.session;
  if (port) {
    await cookies.set({
      url: origin,
      name: DEV_BACKEND_COOKIE,
      value: String(port),
      path: "/",
      httpOnly: true,
      sameSite: "strict",
    });
  } else {
    await cookies.remove(origin, DEV_BACKEND_COOKIE);
  }
}

async function loadRenderer(port) {
  await waitForDevRenderer();
  await clearRendererCaches();
  // Arranque o reintento: la ventana queda en el lobby.
  if (projectHosts) projectHosts.windowAtLobby();
  await setDevBackendCookie(null);
  closeGuard.allowRenderer();
  try {
    await mainWindow.loadURL(rendererUrl(port));
  } catch (error) {
    closeGuard.invalidateRenderer();
    throw error;
  }
}

// projects.enter / projects.showLobby (ADR 0154). Empaquetado: la ventana carga
// el origen del backend del proyecto (o el del lobby). Desarrollo: fija o borra
// la cookie del proxy y recarga el origen de Vite.
async function showProjectWindow(project) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const port = project ? project.port : backendPort;
  if (!port) throw new Error("El motor del lobby no está disponible.");
  await waitForDevRenderer();
  await setDevBackendCookie(project ? project.port : null);
  closeGuard.allowRenderer();
  try {
    await mainWindow.loadURL(rendererUrl(port));
  } catch (error) {
    closeGuard.invalidateRenderer();
    throw error;
  }
}

// Patterns que R/plumber/httpuv imprimen cuando falla al bindear el
// puerto. Los usamos para detectar el caso TOCTOU (alguien robó el
// puerto entre findFreePort y el spawn) y reintentar automáticamente
// con otro puerto en vez de tirar un error definitivo al usuario.
const PORT_BIND_ERROR_PATTERNS = [
  /eaddrinuse/i,
  /address already in use/i,
  /failed to create server/i,
  /httpuv.*bind/i
];

function lookedLikePortBindError(stderrSoFar) {
  return PORT_BIND_ERROR_PATTERNS.some((rx) => rx.test(stderrSoFar));
}

// Un solo intento de arranque. Si detecta error de bind en stderr antes
// del healthcheck, mata el proceso y devuelve { bound: false } para que
// startBackend reintente con otro puerto. Si todo va bien, devuelve
// { bound: true, port }.
// Lanza un proceso R con launch.R en `port` y espeja su salida al log. Lo usan
// el backend del lobby y los backends de cada proyecto (ADR 0154).
function launchRProcess(rscript, launchScript, root, port, logPrefix = "[prosecnur-r]", { projectBackend = false } = {}) {
  const backendEnv = { ...process.env };
  delete backendEnv.ELECTRON_RUN_AS_NODE;
  // Un backend de proyecto no precarga el proyecto de arranque del lobby.
  if (projectBackend) delete backendEnv.PULSO_BOOTSTRAP_PROJECT;
  const proc = spawn(rscript, [launchScript], {
    cwd: root,
    env: {
      ...backendEnv,
      ...entornoCarpetaPersonal({ env: backendEnv, documentos: () => app.getPath("documents") }),
      PULSO_HOST: HOST,
      PULSO_PORT: String(port),
      PULSO_OPEN_BROWSER: "false",
      PULSO_SHUTDOWN_TOKEN: SHUTDOWN_TOKEN,
      // El backend se apaga solo si este proceso desaparece (ADR 0154: con varios R, un cierre por señal o una
      // caída de Electron dejaba backends huérfanos). No en Windows: allí tools::pskill siempre termina el proceso
      // (TerminateProcess), así que consultar con la señal 0 mataría a Electron.
      ...(process.platform === "win32" ? {} : { PULSO_PARENT_PID: String(process.pid) })
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  const output = { stderr: "" };
  proc.stdout.on("data", (chunk) => {
    const s = `${logPrefix} ${chunk}`;
    stdoutMirror.write(s);
    writeLog(s);
  });
  proc.stderr.on("data", (chunk) => {
    const s = `${logPrefix} ${chunk}`;
    stderrMirror.write(s);
    writeLog(s);
    output.stderr += chunk.toString("utf8");
  });
  return { proc, output };
}

async function spawnBackendOnce(rscript, launchScript, root, port) {
  const { proc, output } = launchRProcess(rscript, launchScript, root, port);

  backend = proc;
  backendPort = port;

  proc.on("exit", (code, signal) => {
    // Si el backend fue reemplazado durante un reintento, su salida tardía no
    // describe al motor actual y no debe abrir un diálogo falso.
    if (backend !== proc) return;
    backend = null;
    backendPort = null;
    // El proyecto que alojaba el lobby murió con su proceso.
    if (projectHosts) projectHosts.lobbyLost();
    // Ignoramos exits esperados: shutdown del usuario (backendStopping) y
    // reintentos por bind error (expectingBackendRestart). Solo disparamos
    // la UI de error si fue un crash real post-startup.
    if (backendStopping || expectingBackendRestart) return;
    if (code === 0) return;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    // El código de salida sirve al soporte y va al registro, no al aviso.
    writeLog(`[backend] el motor del selector terminó (código ${code ?? "n/a"}, señal ${signal ?? "n/a"})\n`);
    showBackendError("El motor de R que lo atiende se cerró.");
  });

  try {
    await waitForBackend(port);
    return { bound: true, port };
  } catch (error) {
    // Si el stderr acumulado menciona EADDRINUSE u otro patrón de bind,
    // el puerto fue robado (TOCTOU) o está ocupado. Señalamos retry.
    if (lookedLikePortBindError(output.stderr)) {
      try { proc.kill(); } catch (_e) { /* noop */ }
      backend = null;
      backendPort = null;
      return { bound: false, port, reason: "port_in_use" };
    }
    // Otro tipo de error (ej. R no instalado, paquetes faltantes):
    // dejamos que startBackend lo propague sin reintento.
    throw error;
  }
}

async function startBackendImpl() {
  const root = appRoot();
  configurePptxPreviewRenderer(root);
  const launchScript = path.join(root, "launcher", "launch.R");
  const rscript = process.env.PULSO_RSCRIPT || "Rscript";
  const requestedPort = Number(process.env.PULSO_PORT || (ELECTRON_DEV ? "8787" : "0"));
  const triedPorts = new Set();

  if (ELECTRON_DEV) {
    if (!Number.isInteger(requestedPort) ||
        requestedPort < MIN_R_PORT ||
        requestedPort > MAX_R_PORT) {
      throw new Error(
        `PULSO_PORT debe ser un puerto local válido en modo Electron+Vite. Recibido: ${process.env.PULSO_PORT || "(vacio)"}`
      );
    }
    if (!(await canUsePort(requestedPort))) {
      throw new Error(
        `PULSO_PORT=${requestedPort} ya está ocupado. En modo Electron+Vite no se cambia de puerto automáticamente ` +
        `porque Vite proxya /api a ese puerto. Cierra el proceso que lo usa o elige otro PULSO_PORT.`
      );
    }
  }

  // Hasta 3 intentos: si el spawn falla por bind (TOCTOU entre canUsePort
  // y el listen real de R), buscamos otro puerto y reintentamos. Si es
  // un error de otro tipo, propaga en el primer intento.
  const MAX_ATTEMPTS = ELECTRON_DEV ? 1 : 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let port;
    if (attempt === 1 && requestedPort >= MIN_R_PORT && requestedPort <= MAX_R_PORT) {
      port = requestedPort;
    } else {
      // findFreePort ya intenta preferred → random; si el preferred
      // ya lo usamos, saltará al random automáticamente.
      port = await findFreePort();
      while (triedPorts.has(port)) port = await findFreePort();
    }
    triedPorts.add(port);

    const result = await spawnBackendOnce(rscript, launchScript, root, port);
    if (result.bound) return result.port;

    if (ELECTRON_DEV) {
      throw new Error(
        `PULSO_PORT=${port} no pudo usarse. En modo Electron+Vite no se reintenta con otro puerto.`
      );
    }

    // bind falló por puerto ocupado. Si quedan intentos, loguear y seguir.
    if (attempt < MAX_ATTEMPTS) {
      expectingBackendRestart = true;
      try {
        stderrMirror.write(
          `[prosecnur-desktop] puerto ${port} robado entre check y spawn. Reintentando (${attempt}/${MAX_ATTEMPTS - 1}).\n`
        );
      } finally {
        // El exit handler del proc anterior ya corrió; nuevas spawns
        // deben procesar sus exits normalmente.
        expectingBackendRestart = false;
      }
    } else {
      throw new Error(
        `No se pudo reservar un puerto libre tras ${MAX_ATTEMPTS} intentos. Último: ${port}.`
      );
    }
  }
  // Inalcanzable, pero por completitud del flow-analysis:
  throw new Error("startBackend: estado inesperado.");
}

async function startBackend() {
  if (backendStartPromise) return backendStartPromise;

  const pendingStart = startBackendImpl();
  backendStartPromise = pendingStart;
  try {
    return await pendingStart;
  } finally {
    if (backendStartPromise === pendingStart) {
      backendStartPromise = null;
    }
  }
}

async function stopBackend() {
  if (!backend || backendStopping) return;

  backendStopping = true;
  const proc = backend;
  const port = backendPort;
  backend = null;
  backendPort = null;
  await stopRProcess(proc, port);
}

// Apagado autenticado (token por arranque) y, si no responde, SIGTERM.
async function stopRProcess(proc, port) {
  if (proc.exitCode !== null || proc.signalCode !== null) return;
  if (port) {
    try {
      await requestJson(`http://${HOST}:${port}/api/system/shutdown`, {
        method: "POST",
        timeout: 1500,
        headers: { "X-Pulso-Shutdown-Token": SHUTDOWN_TOKEN }
      });
    } catch (_error) {
      // Si el shutdown HTTP falla, igual matamos el proceso abajo.
    }
  }

  // Medido el 2026-12-01 en la prueba real de varios proyectos: un backend de proyecto registró "Shutdown: quit()"
  // y siguió vivo, huérfano y sin puerto, después de SIGTERM. Se espera la salida y, si no llega, SIGKILL.
  const salio = () => proc.exitCode !== null || proc.signalCode !== null;
  const esperarSalida = (ms) => new Promise((resolve) => {
    if (salio()) { resolve(true); return; }
    const timeout = setTimeout(() => { proc.removeListener("exit", alSalir); resolve(salio()); }, ms);
    function alSalir() { clearTimeout(timeout); resolve(true); }
    proc.once("exit", alSalir);
  });
  if (await esperarSalida(3500)) return;
  try { proc.kill("SIGTERM"); } catch (_error) { /* ya no existe */ }
  if (await esperarSalida(2500)) return;
  try { proc.kill("SIGKILL"); } catch (_error) { /* ya no existe */ }
  await esperarSalida(1500);
}

// Backend de un proyecto que no aloja el lobby (ADR 0154): puerto libre, hasta
// tres intentos si otro proceso lo toma entre la comprobación y el listen.
async function spawnProjectBackend({ onExit } = {}) {
  const root = appRoot();
  const launchScript = path.join(root, "launcher", "launch.R");
  const rscript = process.env.PULSO_RSCRIPT || "Rscript";
  const triedPorts = new Set();
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let port = await findFreePort();
    while (triedPorts.has(port) || port === backendPort) port = await findFreePort();
    triedPorts.add(port);
    const { proc, output } = launchRProcess(
      rscript, launchScript, root, port, `[prosecnur-r:${port}]`, { projectBackend: true }
    );
    let stopping = false;
    proc.on("exit", (code, signal) => {
      writeLog(`[proyectos] motor ${port} terminó (código ${code ?? "n/a"}, señal ${signal ?? "n/a"})\n`);
      if (!stopping && typeof onExit === "function") onExit({ code, signal });
    });
    try {
      await waitForBackend(port);
      return {
        port,
        stop: async () => {
          stopping = true;
          await stopRProcess(proc, port);
        },
      };
    } catch (error) {
      stopping = true;
      try { proc.kill(); } catch (_e) { /* noop */ }
      if (!lookedLikePortBindError(output.stderr) || attempt === MAX_ATTEMPTS) {
        throw new Error(`No arrancó el motor de R para el proyecto: ${error.message}`);
      }
    }
  }
  throw new Error("No arrancó el motor de R para el proyecto.");
}

async function askSaveBeforeClose(project, { ocupado = false } = {}) {
  const options = {
    type: "question",
    title: APP_NAME,
    message: ocupado
      ? `"${project.nombre}" está terminando un cálculo`
      : `"${project.nombre}" tiene cambios sin guardar`,
    detail: ocupado
      ? "No se puede comprobar si tiene cambios sin guardar. Al elegir Guardar, el proyecto se guarda y se cierra cuando termine el cálculo."
      : "Si cierras sin guardar, se pierden los cambios hechos desde el último guardado.",
    buttons: ["Guardar", "No guardar", "Cancelar"],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  };
  const { response } = mainWindow && !mainWindow.isDestroyed()
    ? await dialog.showMessageBox(mainWindow, options)
    : await dialog.showMessageBox(options);
  if (response === 0) return "guardar";
  if (response === 1) return "no-guardar";
  return "cancelar";
}

// El motor del proyecto que se está viendo se detuvo. La pantalla ya no puede leer ni guardar nada: se dice qué se
// perdió y se ofrece volver a abrirlo desde su archivo.
async function showProjectEngineLost(project, perdido) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: "error",
    title: APP_NAME,
    message: `Se detuvo el motor de "${project.nombre}"`,
    detail: [perdido, "Al volver a abrirlo se lee la última versión guardada."].filter(Boolean).join("\n\n"),
    buttons: ["Volver a abrir", "Ir al selector"],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  });
  const action = response === 0
    ? projectHosts.reopen(project.id).then((r) => { if (!r.ok && r.message) throw new Error(r.message); })
    : projectHosts.showLobby();
  await action.catch((error) => {
    writeLog(`[proyectos] no se pudo salir del motor detenido: ${error.message}\n`);
    void dialog.showMessageBox(mainWindow, {
      type: "error", title: APP_NAME, message: `No se pudo abrir "${project.nombre}"`, detail: error.message, buttons: ["Aceptar"],
    });
  });
}

function createProjectRegistry() {
  return createProjectHosts({
    lobbyPort: () => backendPort,
    spawnBackend: spawnProjectBackend,
    request: requestBackend,
    pickOpenPath: async () => {
      const result = await dialog.showOpenDialog(mainWindow || undefined, {
        title: "Abrir proyecto Prosecnur",
        defaultPath: app.getPath("documents"),
        filters: [{ name: "Proyecto Prosecnur", extensions: ["pulso"] }],
        properties: ["openFile"],
      });
      return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
    },
    pickCreatePath: async () => {
      const result = await dialog.showSaveDialog(mainWindow || undefined, {
        title: "Crear proyecto Prosecnur",
        defaultPath: path.join(app.getPath("documents"), "MiProyecto.pulso"),
        filters: [{ name: "Proyecto Prosecnur", extensions: ["pulso"] }],
      });
      return result.canceled || !result.filePath ? null : result.filePath;
    },
    askSaveBeforeClose,
    onEngineLost: (project, perdido) => { void showProjectEngineLost(project, perdido); },
    showWindow: showProjectWindow,
    onChange: (lista) => {
      for (const p of recienListos(proyectosAntes, lista)) avisos.proyectoListo(p);
      proyectosAntes = lista;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("projects:changed", lista);
      }
    },
    recordRecent: (filePath) => {
      pushRecentProject(filePath);
      createMenu();
    },
    notifyError: (message) => {
      writeLog("[proyectos] error informado al usuario\n");
      if (mainWindow && !mainWindow.isDestroyed()) {
        void dialog.showMessageBox(mainWindow, {
          type: "error",
          title: APP_NAME,
          message: "No se pudo completar la operación",
          detail: message,
          buttons: ["Aceptar"],
          noLink: true,
        });
      }
    },
  });
}

function createMenu() {
  const template = [
    ...(process.platform === "darwin" ? [{
      label: APP_NAME,
      submenu: [
        { role: "about" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { type: "separator" },
        { role: "quit", label: "Salir" }
      ]
    }] : []),
    {
      label: "Archivo",
      submenu: [
        {
          label: "Nuevo proyecto…",
          accelerator: "CmdOrCtrl+N",
          click: () => sendMenuCommand("project:new")
        },
        {
          label: "Abrir proyecto…",
          accelerator: "CmdOrCtrl+O",
          click: () => sendMenuCommand("project:open")
        },
        {
          label: "Abrir reciente",
          submenu: buildRecentSubmenu()
        },
        { type: "separator" },
        {
          label: "Guardar",
          accelerator: "CmdOrCtrl+S",
          click: () => sendMenuCommand("project:save")
        },
        {
          label: "Guardar como…",
          accelerator: "CmdOrCtrl+Shift+S",
          click: () => sendMenuCommand("project:saveAs")
        },
        {
          label: "Cerrar proyecto",
          click: () => sendMenuCommand("project:close")
        },
        { type: "separator" },
        {
          label: "Abrir en navegador",
          click: () => {
            const port = currentBackendPort();
            if (port) shell.openExternal(rendererUrl(port));
          }
        },
        { type: "separator" },
        {
          label: "Salir",
          accelerator: process.platform === "darwin" ? undefined : "CmdOrCtrl+Q",
          click: () => requestAppCloseFromRenderer()
        }
      ]
    },
    {
      label: "Edición",
      submenu: [
        { role: "undo", label: "Deshacer" },
        { role: "redo", label: "Rehacer" },
        { type: "separator" },
        { role: "cut", label: "Cortar" },
        { role: "copy", label: "Copiar" },
        { role: "paste", label: "Pegar" },
        { role: "pasteAndMatchStyle", label: "Pegar y adaptar estilo" },
        { role: "delete", label: "Borrar" },
        { role: "selectAll", label: "Seleccionar todo" }
      ]
    },
    {
      label: "Ver",
      submenu: [
        { role: "reload", label: "Recargar" },
        ...((ELECTRON_DEV || AUDIT_LAUNCH.auditEnabled)
          ? [
              { role: "toggleDevTools", label: "Herramientas de desarrollo" },
              { type: "separator" },
            ]
          : []),
        { role: "resetZoom", label: "Tamaño real" },
        { role: "zoomIn", label: "Acercar" },
        { role: "zoomOut", label: "Alejar" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Pantalla completa" }
      ]
    },
    {
      label: "Ayuda",
      submenu: [
        {
          label: "Abrir la carpeta de registros",
          click: () => {
            if (logsDir) shell.openPath(logsDir);
          }
        },
        {
          label: "Diagnóstico del motor R",
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: APP_NAME,
              message: "Estado del motor",
              detail: [
                `Puerto: ${backendPort ?? "no asignado"}`,
                `Proceso R: ${backend && !backend.killed ? "corriendo" : "detenido"}`,
                ...(projectHosts
                  ? projectHosts.list().map((p) => `Proyecto ${p.nombre}: puerto ${p.port || "pendiente"}, ${p.estado}`)
                  : []),
                `Registros: ${logsDir ?? "sin iniciar"}`
              ].join("\n"),
              buttons: ["OK"]
            });
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Higiene de navegación para el renderer. Sin estos guards, si el
// backend R sirve HTML con un <a target="_blank"> o el user clickea
// un link externo, Electron abre una BrowserWindow nueva sin los
// webPreferences hardened del main, lo cual es una puerta que
// preferimos cerrar de una vez.
function hardenWindowNavigation(win) {
  let pendingInternalDataUrl = "";

  const decide = (url, phase) => {
    const policy = createNavigationPolicy({
      rendererOrigins: rendererOrigins(),
      pendingInternalDataUrl,
    });
    const decision = policy.decide(url, { phase });
    if (
      decision.action === "allow" &&
      pendingInternalDataUrl &&
      url === pendingInternalDataUrl
    ) {
      pendingInternalDataUrl = "";
    }
    return decision;
  };

  const openExternalHttps = (url) => {
    void shell.openExternal(url).catch((error) => {
      writeLog(`[navigation] no pude abrir URL externa: ${error.message}\n`);
    });
  };

  const applyNavigationDecision = (event, rawDetails, phase) => {
    const url =
      typeof rawDetails === "string" ? rawDetails : String(rawDetails?.url || "");
    const decision = decide(url, phase);
    if (decision.action === "allow") return;
    event.preventDefault();
    if (decision.action === "open-external") {
      openExternalHttps(decision.url);
    }
  };

  // will-navigate cubre el main frame; will-frame-navigate evita que un
  // iframe futuro cargue un origen no aprobado; will-redirect impide que un
  // origen permitido salte a otro mediante 30x.
  win.webContents.on("will-navigate", (event, details) => {
    applyNavigationDecision(event, details, "navigate");
  });
  win.webContents.on("will-frame-navigate", (event, details) => {
    applyNavigationDecision(event, details, "frame");
  });
  win.webContents.on("will-redirect", (event, details) => {
    applyNavigationDecision(event, details, "redirect");
  });

  // window.open / target=_blank nunca crea una BrowserWindow hija. Solo HTTPS
  // validado sale al navegador del sistema; data:, file:, javascript:, HTTP
  // externo y esquemas custom quedan denegados.
  win.webContents.setWindowOpenHandler(({ url }) => {
    const decision = createNavigationPolicy({
      rendererOrigins: rendererOrigins(),
    }).decide(url);
    if (decision.action === "open-external") {
      openExternalHttps(decision.url);
    }
    return { action: "deny" };
  });

  loadAuthorizedInternalDataUrl = async (url) => {
    pendingInternalDataUrl = url;
    try {
      await win.loadURL(url);
    } finally {
      if (pendingInternalDataUrl === url) pendingInternalDataUrl = "";
    }
  };
}

// CSP defensiva: limita al renderer a conectarse solo a sí mismo (el
// backend R local) y a usar recursos locales. Sin esto, un XSS
// hipotético podría filtrar data a un servidor externo. `connect-src`
// incluye ws://localhost por si agregamos websockets más adelante.
function installCsp() {
  const { session } = require("electron");
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, _permission, callback) => callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Descargas sin diálogo (ADR 0133, fase 3): lo que el renderer descarga va a
  // Descargas del sistema con el mismo nombre y sin sobrescribir; al terminar
  // se avisa al renderer para ofrecer «Abrir» y «Mostrar en la carpeta».
  instalarDescargas(session.defaultSession, {
    downloadsDir: () => app.getPath("downloads"),
    registrar: writeLog,
    notificar: (descarga) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("descarga:terminada", descarga);
      }
    },
  });
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = buildContentSecurityPolicy({
      isDev: ELECTRON_DEV,
      rendererOrigins: rendererOrigins(),
    });
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [csp]
      }
    });
  });
}

// Salir con varios proyectos abiertos (ADR 0154): el renderer resuelve el
// proyecto que muestra; por los demás con cambios se pregunta aquí, con la
// ventana todavía abierta; después se apagan los backends de proyecto y, al
// final (before-quit), el del lobby. Devuelve true mientras haya que esperar.
let projectsQuitState = "pendiente"; // pendiente | preguntando | listo
function holdQuitForProjects() {
  if (!projectHosts || projectsQuitState === "listo") return false;
  if (projectsQuitState === "preguntando") return true;
  projectsQuitState = "preguntando";
  const current = projectHosts.current();
  projectHosts.confirmQuit({ skipId: current ? current.id : null })
    .then(async (result) => {
      if (!result.ok) {
        projectsQuitState = "pendiente";
        return;
      }
      await projectHosts.shutdownAll();
      projectsQuitState = "listo";
      app.quit();
    })
    .catch(async (error) => {
      writeLog(`[proyectos] cierre con error: ${error.message}\n`);
      await projectHosts.shutdownAll().catch(() => {});
      projectsQuitState = "listo";
      app.quit();
    });
  return true;
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 1040,
    minHeight: 700,
    title: APP_NAME,
    icon: APP_ICON_PATH,
    backgroundColor: "#f3f5f9", // --pulso-bg: el primer frame ya es de la paleta (L32)
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: ELECTRON_DEV || AUDIT_LAUNCH.auditEnabled,
      // Bridge mínimo entre renderer y main: dialogs nativos, recientes y
      // eventos de menú. Ver desktop/preload.cjs para la superficie.
      preload: path.join(__dirname, "preload.cjs")
    }
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());
  // Cada proyecto carga en su propio puerto: el tamaño elegido en Ajustes se vuelve a aplicar en cada carga.
  mainWindow.webContents.on("did-finish-load", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.setZoomFactor(preferencias.leer().tamanoInterfaz);
  });
  mainWindow.on("close", (event) => {
    if (closeGuard.shouldBlockClose()) {
      event.preventDefault();
      requestAppCloseFromRenderer();
      return;
    }
    // Con la ventana todavía abierta se pregunta por los demás proyectos.
    if (holdQuitForProjects()) event.preventDefault();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
    loadAuthorizedInternalDataUrl = null;
    closeGuard.invalidateRenderer();
  });

  hardenWindowNavigation(mainWindow);
  showLoading();

  try {
    const port = await startBackend();
    // Paramos el update del loading ANTES del loadURL final. Si quedara
    // corriendo, el setInterval sobrescribiría la app real con la
    // pantalla de loading 5s después.
    stopLoadingUpdates();
    await loadRenderer(port);
    flushPendingLaunchProject();
  } catch (error) {
    stopLoadingUpdates();
    // Dialog con botones Reintentar / Ver registros / Salir en vez del
    // showError estático que dejaba al usuario sin salida.
    showBackendError(error.message || String(error), { alArrancar: true });
  }
}

const gotLock = ALLOW_MULTI_INSTANCE || app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  pendingLaunchProject = pulsoArgFromArgv(process.argv);

  app.on("second-instance", (_event, argv) => {
    const filePath = pulsoArgFromArgv(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    if (filePath) queueProjectOpen(filePath);
  });

  app.whenReady().then(async () => {
    app.setName(APP_NAME);
    // En build empaquetado el Dock ya toma el .icns del bundle (mac/icon en
    // desktop/package.json), pero en `electron .` (dev, no empaquetado) el
    // Dock cae al icono generico de Electron salvo que lo fijemos a mano.
    if (process.platform === "darwin" && app.dock && !app.isPackaged) {
      try {
        app.dock.setIcon(APP_ICON_PATH);
      } catch (err) {
        writeLog(`[icon] no se pudo fijar el icono del Dock en dev: ${err && err.message ? err.message : err}\n`);
      }
    }
    initLogs();
    // En .dmg empaquetado para mac, instalar R framework y paquetes la primera
    // vez antes de levantar el backend. En Windows el Setup.exe ya hizo todo
    // esto durante la instalacion, asi que no hay nada que hacer en runtime.
    try {
      const macSetup = await bootstrapMacRuntime({ logger: writeLog, appRoot: appRoot() });
      if (macSetup.rscriptPath) {
        process.env.PULSO_RSCRIPT = macSetup.rscriptPath;
      }
      if (macSetup.libraryDir) {
        process.env.R_LIBS_USER = macSetup.libraryDir;
      }
      // Rscript lee RHOME para elegir qué R arranca: el R 4.5 propio de la app,
      // aunque el R por defecto de la Mac sea otro (ver mac-bootstrap.cjs).
      if (macSetup.rHome) {
        process.env.RHOME = macSetup.rHome;
      }
    } catch (err) {
      writeLog(`[bootstrap] falló: ${err && err.message ? err.message : err}\n`);
      app.quit();
      return;
    }
    // IPC handlers (project:openDialog, saveDialog, getRecent, etc.) deben
    // registrarse antes de que el renderer cargue el preload, sino los
    // primeros invokes fallan con "No handler registered". whenReady es
    // el primer hook seguro.
    projectHosts = createProjectRegistry();
    registerIpcHandlers();
    // CSP instalada antes del loadURL del renderer.
    installCsp();
    createMenu();
    createWindow();
    setupAutoUpdaterIfEnabled({ logger: writeLog });
  });

  app.on("window-all-closed", () => {
    app.quit();
  });

  app.on("before-quit", (event) => {
    if (closeGuard.shouldBlockClose()) {
      event.preventDefault();
      requestAppCloseFromRenderer();
      return;
    }
    if (holdQuitForProjects()) {
      event.preventDefault();
      return;
    }
    if (backend && !backendStopping) {
      event.preventDefault();
      stopBackend().finally(() => app.quit());
    }
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      const projects = projectHosts ? projectHosts.shutdownAll() : Promise.resolve();
      Promise.allSettled([projects, stopBackend()]).finally(() => {
        process.exit(0);
      });
    });
  }
}
