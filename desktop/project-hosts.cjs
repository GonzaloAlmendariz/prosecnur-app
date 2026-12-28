"use strict";

// =============================================================================
// project-hosts.cjs: registro de proyectos abiertos (ADR 0154)
// =============================================================================
// Un proceso R por proyecto abierto. El backend que arranca con la app aloja el
// lobby y no aloja ningún proyecto; cada proyecto se lanza en su propio backend.
// Reglas que este módulo hace cumplir:
//
//   - tope de proyectos abiertos (3): el cuarto devuelve E_TOPE;
//   - una preparación a la vez: abrir el .pulso es inmediato y el warmup entra
//     en una cola FIFO; mientras espera, el proyecto está "espera";
//   - autoEntrar sólo para el proyecto que se abrió sin ningún otro abierto;
//   - cerrar consulta `GET /api/project/status` y, con cambios, pregunta
//     Guardar / No guardar / Cancelar; Cancelar no apaga nada. Un motor que no
//     contesta está calculando, no libre de cambios: también se pregunta.
//
// No depende de Electron: el proceso principal inyecta cómo lanzar un backend,
// cómo hablarle por HTTP, los diálogos y la ventana. Así las reglas se prueban
// en `desktop/tests/project-hosts.test.cjs` sin levantar R ni Electron.

const path = require("node:path");
const { randomUUID } = require("node:crypto");

const TOPE = 3;
const POLL_MS = 1000;
const MAX_POLL_FAILURES = 5;
// Espera de la consulta de cambios antes de dar el motor por ocupado.
const STATUS_MS = 6000;
// Guardar espera a que el motor termine lo que calcula: Monitoreo de un estudio grande pasa de los 2 minutos.
const SAVE_MS = 30 * 60 * 1000;

const ESTADOS = Object.freeze(["abriendo", "espera", "preparando", "listo", "error"]);

function apiErrorMessage(response, fallback) {
  const body = response && response.body;
  const message = body && body.error && typeof body.error.message === "string"
    ? body.error.message
    : "";
  return message || fallback;
}

function isOk(response) {
  return Boolean(response) && response.status >= 200 && response.status < 300;
}

function headerValue(headers, name) {
  if (!headers) return "";
  const raw = headers[name.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || "");
  return typeof raw === "string" ? raw : "";
}

function nombreDesdeApertura(filePath, body) {
  const manifest = body && body.manifest && typeof body.manifest === "object" ? body.manifest : null;
  const declarado = manifest && typeof manifest.project_name === "string" ? manifest.project_name.trim() : "";
  return declarado || path.basename(filePath, path.extname(filePath));
}

// Lo que se perdió al detenerse un motor: cuándo se guardó por última vez y qué áreas tenían cambios. El motor ya no
// responde, así que sale de lo último que anotó la ventana del proyecto. Lo que no se sabe se omite.
function textoMotorDetenido(resumen) {
  const partes = [];
  if (resumen && resumen.guardadoEn) partes.push(`Último guardado: ${resumen.guardadoEn}.`);
  if (resumen && resumen.sinGuardar) {
    partes.push(resumen.cambios.length
      ? `Cambios sin guardar: ${resumen.cambios.join(", ")}.`
      : "Había cambios sin guardar.");
  } else if (resumen) {
    partes.push("No había cambios sin guardar.");
  }
  return partes.join(" ");
}

const MAX_CAMBIOS = 20;
const texto = (valor, tope) => (typeof valor === "string" ? valor.trim().slice(0, tope) : "");

// El resumen llega de la ventana: solo se conserva lo que el aviso muestra.
function limpiarResumen(crudo) {
  if (!crudo || typeof crudo !== "object") return null;
  const cambios = Array.isArray(crudo.cambios) ? crudo.cambios : [];
  return {
    guardadoEn: texto(crudo.guardadoEn, 60),
    sinGuardar: crudo.sinGuardar === true,
    cambios: cambios.map((c) => texto(c, 80)).filter(Boolean).slice(0, MAX_CAMBIOS),
  };
}

function createProjectHosts({
  lobbyPort,
  spawnBackend,
  request,
  pickOpenPath = async () => null,
  pickCreatePath = async () => null,
  askSaveBeforeClose = async () => "cancelar",
  showWindow = async () => {},
  onChange = () => {},
  recordRecent = () => {},
  notifyError = () => {},
  // El motor del proyecto que muestra la ventana se detuvo: recibe el proyecto y lo que se perdió.
  onEngineLost = () => {},
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancelSchedule = (handle) => clearTimeout(handle),
  now = () => Date.now(),
  newId = () => randomUUID(),
  tope = TOPE,
  pollMs = POLL_MS,
  maxPollFailures = MAX_POLL_FAILURES,
} = {}) {
  if (typeof lobbyPort !== "function") throw new TypeError("lobbyPort debe ser una función");
  if (typeof spawnBackend !== "function") throw new TypeError("spawnBackend debe ser una función");
  if (typeof request !== "function") throw new TypeError("request debe ser una función");

  // id -> registro interno. El orden de inserción es el orden de apertura.
  const registry = new Map();
  // Ids en espera de su warmup, en orden de llegada.
  const queue = [];
  let activeId = null;
  let currentId = null;
  const closing = new Map();

  function snapshot(entry) {
    return {
      id: entry.id,
      path: entry.path,
      nombre: entry.nombre,
      color: entry.color,
      estado: entry.estado,
      port: entry.port,
      sid: entry.sid,
      alojaLobby: entry.alojaLobby,
      abiertoEn: entry.abiertoEn,
      warmup: {
        jobId: entry.warmup.jobId,
        inicioMs: entry.warmup.inicioMs,
        progress: entry.warmup.progress,
        result: entry.warmup.result,
        estimacion: entry.warmup.estimacion,
      },
      error: entry.error,
      // Con la sesión abierta y el motor en marcha se puede entrar aunque la preparación haya fallado.
      motorActivo: Boolean(entry.sid) && !motorCaido(entry),
      autoEntrar: entry.autoEntrar,
      sinGuardar: entry.sinGuardar,
      guardando: entry.guardando,
    };
  }

  function list() {
    return Array.from(registry.values()).map(snapshot);
  }

  function emit() {
    try {
      onChange(list());
    } catch (_error) {
      // Un suscriptor roto no detiene el registro.
    }
  }

  function call(entry, method, urlPath, { body, timeout } = {}) {
    return request(entry.port, { method, path: urlPath, sid: entry.sid, body, timeout });
  }

  function lobbyHolder() {
    for (const entry of registry.values()) {
      if (entry.alojaLobby) return entry;
    }
    return null;
  }

  function fail(code, message) {
    return { ok: false, code, message };
  }

  // ---------------------------------------------------------------------------
  // Cola de preparación
  // ---------------------------------------------------------------------------

  function stopPolling(entry) {
    if (entry.pollTimer !== null) {
      cancelSchedule(entry.pollTimer);
      entry.pollTimer = null;
    }
  }

  function enqueueWarmup(entry) {
    if (activeId === null && queue.length === 0) {
      startWarmup(entry);
      return;
    }
    entry.estado = "espera";
    queue.push(entry.id);
    emit();
  }

  function pump() {
    while (activeId === null && queue.length) {
      const id = queue.shift();
      const entry = registry.get(id);
      if (entry && entry.estado === "espera") {
        startWarmup(entry);
        return;
      }
    }
  }

  async function startWarmup(entry) {
    activeId = entry.id;
    entry.estado = "preparando";
    entry.error = null;
    entry.warmup = { jobId: null, inicioMs: now(), progress: null, result: null, estimacion: null };
    entry.pollFailures = 0;
    emit();
    let response;
    try {
      response = await call(entry, "POST", "/api/project/warmup", { body: { mode: "full" }, timeout: 30000 });
    } catch (error) {
      finishWarmup(entry, "error", null, `No se pudo iniciar la preparación: ${error.message}`);
      return;
    }
    if (registry.get(entry.id) !== entry || activeId !== entry.id) return;
    const jobId = response && response.body && typeof response.body.job_id === "string"
      ? response.body.job_id
      : "";
    if (!isOk(response) || !jobId) {
      finishWarmup(entry, "error", null, apiErrorMessage(response, "El motor no inició la preparación."));
      return;
    }
    entry.warmup.jobId = jobId;
    // La respuesta trae la apertura anterior (ultima_apertura, tareas_ms); el renderer la lee cruda.
    entry.warmup.estimacion = response.body && typeof response.body === "object" ? response.body.estimacion || response.body : null;
    emit();
    schedulePoll(entry);
  }

  function schedulePoll(entry) {
    stopPolling(entry);
    entry.pollTimer = schedule(() => {
      entry.pollTimer = null;
      void pollOnce(entry);
    }, pollMs);
  }

  async function pollOnce(entry) {
    if (registry.get(entry.id) !== entry || activeId !== entry.id) return;
    let response;
    try {
      response = await call(entry, "GET", `/api/jobs/${encodeURIComponent(entry.warmup.jobId)}`, { timeout: 10000 });
    } catch (error) {
      response = null;
    }
    if (registry.get(entry.id) !== entry || activeId !== entry.id) return;
    if (!isOk(response) || !response.body || typeof response.body !== "object") {
      entry.pollFailures += 1;
      if (entry.pollFailures >= maxPollFailures) {
        finishWarmup(entry, "error", null, apiErrorMessage(response, "Se perdió el contacto con la preparación."));
        return;
      }
      schedulePoll(entry);
      return;
    }
    entry.pollFailures = 0;
    const snap = response.body;
    entry.warmup.progress = snap.progress === undefined ? null : snap.progress;
    if (snap.status === "done") {
      finishWarmup(entry, "listo", snap.result_data === undefined ? null : snap.result_data, null);
      return;
    }
    if (snap.status === "error" || snap.status === "cancelled") {
      const message = typeof snap.error === "string" && snap.error
        ? snap.error
        : "La preparación no terminó.";
      finishWarmup(entry, "error", snap.result_data === undefined ? null : snap.result_data, message);
      return;
    }
    emit();
    schedulePoll(entry);
  }

  function finishWarmup(entry, estado, result, error) {
    stopPolling(entry);
    if (activeId === entry.id) activeId = null;
    if (registry.get(entry.id) === entry) {
      entry.estado = estado;
      entry.warmup.result = result;
      entry.error = error;
      emit();
      if (estado === "listo" && entry.autoEntrar && currentId === null) {
        void enter(entry.id).catch((err) => notifyError(`No se pudo entrar al proyecto: ${err.message}`));
      }
    }
    pump();
  }

  // ---------------------------------------------------------------------------
  // Abrir y crear
  // ---------------------------------------------------------------------------

  function findByPath(filePath) {
    for (const entry of registry.values()) {
      if (entry.path === filePath) return entry;
    }
    return null;
  }

  function reserve(filePath) {
    const entry = {
      id: newId(),
      path: filePath,
      nombre: path.basename(filePath, path.extname(filePath)),
      // Color del isotipo declarado en la Ficha del estudio; se lee de /api/project/status.
      color: "marino",
      estado: "abriendo",
      port: 0,
      sid: null,
      alojaLobby: false,
      abiertoEn: now(),
      warmup: { jobId: null, inicioMs: null, progress: null, result: null, estimacion: null },
      error: null,
      // Regla 8: entra sola sólo si se abrió sin ningún otro proyecto abierto.
      autoEntrar: registry.size === 0,
      // Cambios sin guardar según la última lectura; null si no se sabe.
      sinGuardar: null,
      // Último guardado y áreas con cambios, según la ventana del proyecto.
      resumen: null,
      guardando: false,
      backend: null,
      pollTimer: null,
      pollFailures: 0,
    };
    registry.set(entry.id, entry);
    return entry;
  }

  // Cada proyecto en su propio backend, también el primero. El backend del lobby no aloja ninguno: si lo hiciera, un
  // cálculo largo de ese proyecto (R atiende una petición a la vez) dejaba sin respuesta "Ir al selector", que carga
  // la página del lobby desde ese mismo proceso. Medido el 2026-12-01 con Monitoreo de acreditación (124 s).
  async function assignHost(entry) {
    const backend = await spawnBackend({
      onExit: () => handleBackendExit(entry),
    });
    entry.backend = backend;
    entry.port = backend.port;
  }

  async function release(entry) {
    if (entry.alojaLobby) {
      if (entry.sid) {
        try {
          await call(entry, "POST", "/api/project/close", { timeout: 10000 });
        } catch (_error) {
          // Si el backend del lobby no responde, igual se libera el registro.
        }
      }
      return;
    }
    if (entry.backend) {
      const backend = entry.backend;
      entry.backend = null;
      try {
        await backend.stop();
      } catch (_error) {
        // El proceso ya no existe o no respondió: nada más que hacer.
      }
    }
  }

  function forget(entry) {
    stopPolling(entry);
    registry.delete(entry.id);
    const queued = queue.indexOf(entry.id);
    if (queued >= 0) queue.splice(queued, 1);
    if (activeId === entry.id) {
      activeId = null;
      pump();
    }
  }

  async function prepareProject(filePath, initSession) {
    if (registry.size >= tope) {
      return fail("E_TOPE", `Ya hay ${tope} proyectos abiertos. Cierra uno para abrir otro.`);
    }
    const entry = reserve(filePath);
    emit();
    try {
      await assignHost(entry);
      emit();
      await initSession(entry);
    } catch (error) {
      forget(entry);
      await release(entry);
      emit();
      return fail("E_APERTURA", error.message || String(error));
    }
    if (registry.get(entry.id) !== entry) {
      // Se cerró mientras se abría.
      return fail("E_APERTURA", "El proyecto se cerró antes de terminar de abrirse.");
    }
    try {
      recordRecent(entry.path);
    } catch (_error) {
      // Los recientes son conveniencia; no bloquean la apertura.
    }
    enqueueWarmup(entry);
    return { ok: true, id: entry.id };
  }

  async function open(rawPath) {
    if (registry.size >= tope) {
      return fail("E_TOPE", `Ya hay ${tope} proyectos abiertos. Cierra uno para abrir otro.`);
    }
    let chosen = typeof rawPath === "string" && rawPath ? rawPath : null;
    if (!chosen) chosen = await pickOpenPath();
    if (!chosen) return fail("E_CANCELADO", "No se eligió ningún proyecto.");
    const filePath = path.resolve(chosen);
    const existing = findByPath(filePath);
    if (existing) return { ok: true, id: existing.id };

    return prepareProject(filePath, async (entry) => {
      const response = await call(entry, "POST", "/api/project/open", {
        body: { path: filePath },
        timeout: 120000,
      });
      if (!isOk(response)) {
        throw new Error(apiErrorMessage(response, `No se pudo abrir ${path.basename(filePath)}.`));
      }
      const sid = headerValue(response.headers, "x-pulso-session") ||
        (response.body && typeof response.body.session_id === "string" ? response.body.session_id : "");
      if (!sid) throw new Error("El motor abrió el proyecto pero no devolvió la sesión.");
      entry.sid = sid;
      // Una copia automática se abre sobre su archivo original: ese es el que se guarda y el que va a recientes.
      if (response.body && response.body.recuperado === true && typeof response.body.project_path === "string") {
        entry.path = path.resolve(response.body.project_path);
      }
      entry.nombre = nombreDesdeApertura(entry.path, response.body);
      await leerIdentidad(entry);
    });
  }

  // Nombre declarado y color del proyecto, tal como los publica su backend. Si la lectura falla se conserva lo
  // que había: la identidad no bloquea abrir ni refrescar.
  async function leerIdentidad(entry) {
    let response;
    try {
      response = await call(entry, "GET", "/api/project/status", { timeout: 10000 });
    } catch (_error) {
      return false;
    }
    if (!isOk(response) || !response.body || typeof response.body !== "object") return false;
    const nombre = typeof response.body.nombre_estudio === "string" ? response.body.nombre_estudio.trim() : "";
    const color = typeof response.body.color_proyecto === "string" ? response.body.color_proyecto.trim() : "";
    if (nombre) entry.nombre = nombre;
    if (color) entry.color = color;
    entry.sinGuardar = response.body.dirty === true;
    return true;
  }

  // La Ficha del estudio cambió el nombre o el color: se relee para que el lobby y el chip lo muestren ya.
  async function refresh(id) {
    const entry = registry.get(String(id || ""));
    if (!entry || !entry.sid || !entry.port) return { ok: false };
    const ok = await leerIdentidad(entry);
    emit();
    return { ok };
  }

  // La ventana del proyecto anota su último guardado y sus áreas con cambios cada vez que cambian.
  function anotarGuardado(crudo) {
    const entry = currentId ? registry.get(currentId) : null;
    const resumen = limpiarResumen(crudo);
    if (!entry || !resumen) return { ok: false };
    entry.resumen = resumen;
    return { ok: true };
  }

  async function create() {
    if (registry.size >= tope) {
      return fail("E_TOPE", `Ya hay ${tope} proyectos abiertos. Cierra uno para abrir otro.`);
    }
    const chosen = await pickCreatePath();
    if (!chosen) return fail("E_CANCELADO", "No se eligió dónde guardar el proyecto.");
    let filePath = path.resolve(chosen);
    if (!/\.pulso$/i.test(filePath)) filePath = `${filePath}.pulso`;
    const existing = findByPath(filePath);
    if (existing) return { ok: true, id: existing.id };

    return prepareProject(filePath, async (entry) => {
      const session = await call(entry, "POST", "/api/session?fresh=1", { timeout: 30000 });
      const sid = headerValue(session.headers, "x-pulso-session") ||
        (session.body && typeof session.body.session_id === "string" ? session.body.session_id : "");
      if (!isOk(session) || !sid) {
        throw new Error(apiErrorMessage(session, "El motor no creó la sesión del proyecto."));
      }
      entry.sid = sid;
      const projectName = path.basename(filePath, path.extname(filePath));
      const saved = await call(entry, "POST", "/api/project/save", {
        body: { path: filePath, project_name: projectName },
        timeout: 120000,
      });
      if (!isOk(saved)) {
        throw new Error(apiErrorMessage(saved, `No se pudo crear ${path.basename(filePath)}.`));
      }
      entry.nombre = projectName;
    });
  }

  // ---------------------------------------------------------------------------
  // Ventana
  // ---------------------------------------------------------------------------

  async function enter(id) {
    const entry = registry.get(id);
    if (!entry) throw new Error("E_PROYECTO_DESCONOCIDO");
    if (entry.estado === "abriendo" || !entry.port || !entry.sid) {
      throw new Error("E_PROYECTO_NO_ABIERTO");
    }
    currentId = entry.id;
    await showWindow(snapshot(entry));
  }

  async function showLobby() {
    currentId = null;
    await showWindow(null);
    // Las tarjetas dicen qué proyectos tienen cambios sin guardar.
    for (const entry of registry.values()) {
      if (entry.estado === "listo") void refresh(entry.id);
    }
  }

  function current() {
    const entry = currentId ? registry.get(currentId) : null;
    return entry ? snapshot(entry) : null;
  }

  // La ventana volvió al lobby por un camino que no pasó por showLobby (por
  // ejemplo, el reintento tras caerse el motor).
  function windowAtLobby() {
    currentId = null;
  }

  // ---------------------------------------------------------------------------
  // Cerrar
  // ---------------------------------------------------------------------------

  // "con-cambios", "sin-cambios" u "ocupado". Un motor vivo que no contesta está
  // calculando (R atiende una petición a la vez) y puede tener cambios: antes se
  // tomaba por "sin cambios" y el proyecto se cerraba sin preguntar.
  async function readUnsaved(entry) {
    let status;
    try {
      status = await call(entry, "GET", "/api/project/status", { timeout: STATUS_MS });
    } catch (_error) {
      return motorCaido(entry) ? "sin-cambios" : "ocupado";
    }
    if (!isOk(status) || !status.body) return motorCaido(entry) ? "sin-cambios" : "ocupado";
    return status.body.dirty === true ? "con-cambios" : "sin-cambios";
  }

  // El proceso del proyecto terminó: ya no hay memoria que guardar.
  function motorCaido(entry) {
    return !entry.alojaLobby && !entry.backend;
  }

  // Guarda un proyecto y devuelve null, o el mensaje del fallo.
  async function saveEntry(entry) {
    entry.guardando = true;
    emit();
    let saved;
    try {
      saved = await call(entry, "POST", "/api/project/save", { body: {}, timeout: SAVE_MS });
    } catch (error) {
      saved = { status: 0, body: { error: { message: error.message } } };
    }
    entry.guardando = false;
    const ok = isOk(saved);
    if (ok) entry.sinGuardar = false;
    emit();
    return ok ? null : apiErrorMessage(saved, `No se pudo guardar ${entry.nombre}.`);
  }

  // Guardar desde la tarjeta del selector.
  async function save(id) {
    const entry = registry.get(String(id || ""));
    if (!entry || !entry.sid || !entry.port || entry.guardando) return { ok: false };
    const message = await saveEntry(entry);
    return message ? { ok: false, message } : { ok: true };
  }

  // Devuelve "seguir" o "cancelar".
  async function resolveUnsaved(entry) {
    if (!entry.sid) return "seguir";
    const estado = await readUnsaved(entry);
    if (estado === "sin-cambios") return "seguir";
    const choice = await askSaveBeforeClose(snapshot(entry), { ocupado: estado === "ocupado" });
    if (choice === "cancelar") return "cancelar";
    if (choice === "guardar") {
      const message = await saveEntry(entry);
      if (message) {
        notifyError(message);
        return "cancelar";
      }
    }
    return "seguir";
  }

  async function closeImpl(entry) {
    if (entry.estado === "abriendo") return { ok: false };
    const decision = await resolveUnsaved(entry);
    if (decision === "cancelar") return { ok: false, cancelado: true };
    if (registry.get(entry.id) !== entry) return { ok: true };
    const wasCurrent = currentId === entry.id;
    const wasActiveJob = activeId === entry.id ? entry.warmup.jobId : null;
    forget(entry);
    if (wasActiveJob && entry.alojaLobby) {
      try {
        await call(entry, "POST", `/api/jobs/${encodeURIComponent(wasActiveJob)}/cancel`, { timeout: 5000 });
      } catch (_error) {
        // El job del lobby se cancela por cortesía; si falla, termina solo.
      }
    }
    await release(entry);
    emit();
    if (wasCurrent) await showLobby();
    return { ok: true };
  }

  async function close(id) {
    const entry = registry.get(id);
    if (!entry) return { ok: false };
    if (closing.has(id)) return closing.get(id);
    const pending = closeImpl(entry).finally(() => closing.delete(id));
    closing.set(id, pending);
    return pending;
  }

  // Antes de salir de la app: pregunta por los proyectos con cambios sin
  // guardar, salvo el que muestra la ventana (ese lo resuelve el renderer).
  async function confirmQuit({ skipId = null } = {}) {
    for (const entry of Array.from(registry.values())) {
      if (entry.id === skipId || entry.estado === "abriendo") continue;
      const decision = await resolveUnsaved(entry);
      if (decision === "cancelar") return { ok: false, cancelado: true };
    }
    return { ok: true };
  }

  async function shutdownAll() {
    const entries = Array.from(registry.values());
    for (const entry of entries) stopPolling(entry);
    registry.clear();
    queue.length = 0;
    activeId = null;
    currentId = null;
    await Promise.all(entries.filter((entry) => !entry.alojaLobby).map((entry) => release(entry)));
  }

  // ---------------------------------------------------------------------------
  // Caídas de backend
  // ---------------------------------------------------------------------------

  function handleBackendExit(entry) {
    if (registry.get(entry.id) !== entry || !entry.backend) return;
    entry.backend = null;
    const wasActive = activeId === entry.id;
    stopPolling(entry);
    const queued = queue.indexOf(entry.id);
    if (queued >= 0) queue.splice(queued, 1);
    entry.estado = "error";
    const perdido = textoMotorDetenido(entry.resumen);
    entry.error = ["El motor de este proyecto se detuvo.", perdido].filter(Boolean).join(" ");
    if (wasActive) activeId = null;
    emit();
    if (currentId === entry.id) onEngineLost(snapshot(entry), perdido);
    if (wasActive) pump();
  }

  // Vuelve a abrir, desde su archivo, un proyecto cuyo motor se detuvo, y entra cuando termina de prepararse.
  async function reopen(id) {
    const entry = registry.get(String(id || ""));
    if (!entry || !motorCaido(entry)) return { ok: false };
    const filePath = entry.path;
    forget(entry);
    emit();
    await showLobby();
    const result = await open(filePath);
    const nueva = result.ok ? registry.get(result.id) : null;
    if (nueva && nueva.estado === "listo" && currentId === null) await enter(nueva.id);
    else if (nueva) nueva.autoEntrar = true;
    return result;
  }

  // El backend del lobby se cayó y se reinició: el proyecto que alojaba ya no
  // existe en ningún proceso.
  function lobbyLost() {
    const holder = lobbyHolder();
    if (!holder) return;
    if (currentId === holder.id) currentId = null;
    forget(holder);
    emit();
  }

  function ports() {
    const out = [];
    for (const entry of registry.values()) {
      if (entry.port) out.push(entry.port);
    }
    return out;
  }

  return {
    tope,
    list,
    open,
    create,
    enter,
    save,
    close,
    current,
    showLobby,
    refresh,
    anotarGuardado,
    reopen,
    windowAtLobby,
    confirmQuit,
    shutdownAll,
    lobbyLost,
    ports,
  };
}

module.exports = {
  ESTADOS,
  TOPE,
  createProjectHosts,
  textoMotorDetenido,
};
