"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const { createProjectHosts, textoMotorDetenido } = require("../project-hosts.cjs");

const LOBBY_PORT = 8800;

const flush = () => new Promise((resolve) => setImmediate(resolve));

async function settle(times = 6) {
  for (let i = 0; i < times; i += 1) await flush();
}

// Backend R falso: responde open, warmup, jobs, status, save y close. El estado
// de cada job lo decide la prueba con `finishJob`.
function createFakeWorld({ dirty = {}, copias = {}, failOpen = new Set(), colores = {}, ocupados = new Set() } = {}) {
  const calls = [];
  const jobs = new Map();
  const spawned = [];
  const timers = [];
  const shown = [];
  let nextPort = 9000;
  let nextSid = 1;
  let nextJob = 1;
  let nextId = 1;
  const sidPath = new Map();

  const request = async (port, { method, path: urlPath, sid, body }) => {
    calls.push({ port, method, path: urlPath, sid, body });
    if (method === "POST" && urlPath === "/api/project/open") {
      if (failOpen.has(body.path)) {
        return { status: 404, headers: {}, body: { error: { code: "E_PULSO_NOT_FOUND", message: "No existe el archivo." } } };
      }
      const newSid = `sid-${nextSid++}`;
      sidPath.set(newSid, body.path);
      return {
        status: 200,
        headers: { "x-pulso-session": newSid },
        body: { ok: true, session_id: newSid, project_path: copias[body.path] || body.path, recuperado: Boolean(copias[body.path]), manifest: { project_name: `Estudio ${body.path}` } },
      };
    }
    if (method === "POST" && urlPath === "/api/session?fresh=1") {
      const newSid = `sid-${nextSid++}`;
      return { status: 200, headers: { "x-pulso-session": newSid }, body: { session_id: newSid, reused: false } };
    }
    if (method === "POST" && urlPath === "/api/project/warmup") {
      const jobId = `job-${nextJob++}`;
      jobs.set(jobId, { status: "running", sid, progress: { phase: "datos", percent: 10 } });
      return { status: 200, headers: {}, body: { ok: true, job_id: jobId, kind: "project.warmup" } };
    }
    const jobMatch = /^\/api\/jobs\/([^/]+)$/.exec(urlPath);
    if (method === "GET" && jobMatch) {
      const job = jobs.get(decodeURIComponent(jobMatch[1]));
      return {
        status: 200,
        headers: {},
        body: { id: jobMatch[1], status: job.status, progress: job.progress, result_data: job.result || null, error: null },
      };
    }
    if (method === "GET" && urlPath === "/api/project/status") {
      const ruta = sidPath.get(sid);
      if (ocupados.has(ruta)) throw new Error("El motor local no respondió a tiempo.");
      return {
        status: 200,
        headers: {},
        body: { has_project: true, dirty: Boolean(dirty[ruta]), color_proyecto: colores[ruta] || "marino", nombre_estudio: colores[ruta] ? `Estudio ${colores[ruta]}` : "" },
      };
    }
    if (method === "POST" && urlPath === "/api/project/save") {
      return { status: 200, headers: {}, body: { ok: true } };
    }
    if (method === "POST" && urlPath === "/api/project/close") {
      return { status: 200, headers: {}, body: { ok: true } };
    }
    return { status: 404, headers: {}, body: { error: { message: "ruta falsa" } } };
  };

  const spawnBackend = async ({ onExit }) => {
    const backend = { port: nextPort++, stopped: false, onExit };
    backend.stop = async () => { backend.stopped = true; };
    spawned.push(backend);
    return backend;
  };

  const schedule = (fn) => {
    const timer = { fn, cancelled: false };
    timers.push(timer);
    return timer;
  };
  const cancelSchedule = (timer) => { if (timer) timer.cancelled = true; };

  async function tick() {
    const due = timers.splice(0, timers.length).filter((timer) => !timer.cancelled);
    for (const timer of due) timer.fn();
    await settle();
  }

  // El más reciente: un proyecto que se vuelve a abrir se prepara otra vez.
  function jobFor(path) {
    let ultimo = null;
    for (const [jobId, job] of jobs) {
      if (sidPath.get(job.sid) === path) ultimo = jobId;
    }
    return ultimo;
  }

  function finishJob(path, status = "done") {
    const job = jobs.get(jobFor(path));
    job.status = status;
    job.progress = { phase: "done", percent: 100 };
    job.result = { listo: true };
  }

  return {
    calls,
    jobs,
    spawned,
    shown,
    tick,
    jobFor,
    finishJob,
    deps: {
      lobbyPort: () => LOBBY_PORT,
      spawnBackend,
      request,
      schedule,
      cancelSchedule,
      now: () => 1000,
      newId: () => `p${nextId++}`,
      showWindow: async (project) => { shown.push(project ? project.id : null); },
    },
  };
}

function byPath(hosts, path) {
  return hosts.list().find((entry) => entry.path === path);
}

test("una preparación a la vez: el segundo queda en espera y empieza al terminar el primero", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);

  assert.deepEqual(await hosts.open("/p/a.pulso"), { ok: true, id: "p1" });
  await settle();
  assert.deepEqual(await hosts.open("/p/b.pulso"), { ok: true, id: "p2" });
  await settle();

  assert.equal(byPath(hosts, "/p/a.pulso").estado, "preparando");
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "espera");
  assert.equal(world.jobFor("/p/b.pulso"), null, "el segundo no pide su warmup mientras corre el primero");

  await world.tick();
  assert.deepEqual(byPath(hosts, "/p/a.pulso").warmup.progress, { phase: "datos", percent: 10 });
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "espera");

  world.finishJob("/p/a.pulso");
  await world.tick();

  assert.equal(byPath(hosts, "/p/a.pulso").estado, "listo");
  assert.deepEqual(byPath(hosts, "/p/a.pulso").warmup.result, { listo: true });
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "preparando");
  assert.ok(world.jobFor("/p/b.pulso"), "el segundo pide su warmup al terminar el primero");
  const warmupCall = world.calls.find((c) => c.path === "/api/project/warmup" && c.port === byPath(hosts, "/p/b.pulso").port);
  assert.deepEqual(warmupCall.body, { mode: "full" });
});

test("cada proyecto va a un backend propio y el del lobby queda libre, con su sid", async () => {
  // Medido el 2026-12-01: con el primer proyecto alojado en el backend del lobby, un cálculo largo de ese proyecto
  // (Monitoreo de acreditación, 124 s) dejaba "Ir al selector" sin respuesta hasta que R se liberaba.
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);

  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await settle();

  const a = byPath(hosts, "/p/a.pulso");
  const b = byPath(hosts, "/p/b.pulso");
  assert.equal(a.alojaLobby, false);
  assert.equal(b.alojaLobby, false);
  assert.notEqual(a.port, LOBBY_PORT);
  assert.notEqual(b.port, LOBBY_PORT);
  assert.notEqual(a.port, b.port);
  assert.equal(world.spawned.length, 2);
  assert.equal(a.nombre, "Estudio /p/a.pulso");
  assert.equal(a.sid, "sid-1");
  assert.equal(world.calls.filter((c) => c.port === LOBBY_PORT).length, 0, "nadie le habla al backend del lobby");
  const warmupA = world.calls.find((c) => c.path === "/api/project/warmup" && c.port === a.port);
  assert.equal(warmupA.sid, "sid-1");
});

test("tope 3: el cuarto proyecto devuelve E_TOPE sin pedir diálogo ni lanzar backend", async () => {
  const world = createFakeWorld();
  let dialogs = 0;
  const hosts = createProjectHosts({ ...world.deps, pickOpenPath: async () => { dialogs += 1; return "/p/d.pulso"; } });

  for (const name of ["a", "b", "c"]) {
    const result = await hosts.open(`/p/${name}.pulso`);
    assert.equal(result.ok, true);
  }
  const spawnedBefore = world.spawned.length;
  const fourth = await hosts.open();
  assert.equal(fourth.ok, false);
  assert.equal(fourth.code, "E_TOPE");
  assert.equal(dialogs, 0);
  assert.equal(world.spawned.length, spawnedBefore);
  assert.equal(hosts.list().length, 3);
  assert.equal((await hosts.create()).code, "E_TOPE");
  assert.equal(hosts.tope, 3);
});

test("autoEntrar sólo para el proyecto abierto sin otros; main entra solo cuando termina", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);

  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await settle();
  assert.equal(byPath(hosts, "/p/a.pulso").autoEntrar, true);
  assert.equal(byPath(hosts, "/p/b.pulso").autoEntrar, false);

  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.deepEqual(world.shown, ["p1"]);
  assert.equal(hosts.current().id, "p1");

  await hosts.showLobby();
  world.finishJob("/p/b.pulso");
  await world.tick();
  assert.deepEqual(world.shown, ["p1", null], "el segundo queda listo sin entrar solo");
  assert.equal(hosts.current(), null);
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "listo");
});

test("close con cambios pide diálogo; Cancelar no apaga ni guarda", async () => {
  const world = createFakeWorld({ dirty: { "/p/b.pulso": true } });
  const asked = [];
  let answer = "cancelar";
  const hosts = createProjectHosts({ ...world.deps, askSaveBeforeClose: async (p) => { asked.push(p.id); return answer; } });

  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await settle();
  const b = byPath(hosts, "/p/b.pulso");

  const cancelled = await hosts.close(b.id);
  assert.deepEqual(cancelled, { ok: false, cancelado: true });
  assert.deepEqual(asked, [b.id]);
  const backendB = world.spawned.find((s) => s.port === b.port);
  assert.equal(backendB.stopped, false);
  assert.ok(byPath(hosts, "/p/b.pulso"));
  assert.equal(world.calls.filter((c) => c.path === "/api/project/save").length, 0);

  answer = "guardar";
  const closed = await hosts.close(b.id);
  assert.deepEqual(closed, { ok: true });
  const save = world.calls.find((c) => c.path === "/api/project/save");
  assert.equal(save.sid, b.sid);
  assert.equal(save.port, b.port);
  assert.equal(backendB.stopped, true);
  assert.equal(byPath(hosts, "/p/b.pulso"), undefined);
});

test("close sin cambios no pregunta, apaga el backend del proyecto y la ventana vuelve al lobby", async () => {
  const world = createFakeWorld();
  let asked = 0;
  const hosts = createProjectHosts({ ...world.deps, askSaveBeforeClose: async () => { asked += 1; return "guardar"; } });

  await hosts.open("/p/a.pulso");
  await settle();
  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.equal(hosts.current().id, "p1");

  assert.deepEqual(await hosts.close("p1"), { ok: true });
  assert.equal(asked, 0);
  assert.equal(world.spawned[0].stopped, true, "el backend del proyecto se apaga");
  assert.equal(hosts.current(), null, "cerrar el proyecto que muestra la ventana vuelve al lobby");
  assert.equal(world.shown.at(-1), null);

  // El siguiente proyecto vuelve a entrar solo, en otro backend propio.
  await hosts.open("/p/b.pulso");
  assert.notEqual(byPath(hosts, "/p/b.pulso").port, LOBBY_PORT);
  assert.equal(byPath(hosts, "/p/b.pulso").autoEntrar, true);
  assert.equal(world.spawned.length, 2);
});

test("cerrar el que se prepara libera la cola para el siguiente", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await settle();

  const backendA = world.spawned.find((s) => s.port === byPath(hosts, "/p/a.pulso").port);
  await hosts.close("p1");
  await settle();
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "preparando");
  assert.equal(backendA.stopped, true, "el que se preparaba se apaga con su backend");
});

test("una apertura fallida devuelve E_APERTURA, no ocupa cupo y apaga el backend lanzado", async () => {
  const world = createFakeWorld({ failOpen: new Set(["/p/roto.pulso"]) });
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/a.pulso");

  const result = await hosts.open("/p/roto.pulso");
  assert.equal(result.ok, false);
  assert.equal(result.code, "E_APERTURA");
  assert.equal(result.message, "No existe el archivo.");
  assert.equal(hosts.list().length, 1);
  assert.equal(world.spawned.length, 2);
  assert.equal(world.spawned[0].stopped, false, "el backend del proyecto bueno sigue vivo");
  assert.equal(world.spawned[1].stopped, true, "el backend lanzado para el roto se apaga");

  const cancelled = await hosts.open();
  assert.equal(cancelled.code, "E_CANCELADO");
});

test("si falla la preparación, el proyecto queda abierto y se puede entrar", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/a.pulso");
  await settle();
  world.finishJob("/p/a.pulso", "error");
  await world.tick();
  const proyecto = byPath(hosts, "/p/a.pulso");
  assert.equal(proyecto.estado, "error");
  assert.equal(proyecto.motorActivo, true);
  await hosts.enter(proyecto.id);
  assert.equal(world.shown.at(-1), proyecto.id);

  world.spawned.at(-1).onExit();
  assert.equal(byPath(hosts, "/p/a.pulso").motorActivo, false);
});

test("un backend que se cae marca su proyecto en error y suelta la cola", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await hosts.open("/p/c.pulso");
  await settle();
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "espera");

  world.spawned.find((s) => s.port === byPath(hosts, "/p/b.pulso").port).onExit();
  assert.equal(byPath(hosts, "/p/b.pulso").estado, "error");
  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.equal(byPath(hosts, "/p/c.pulso").estado, "preparando");
});

test("confirmQuit pregunta por los otros proyectos con cambios y respeta Cancelar", async () => {
  const world = createFakeWorld({ dirty: { "/p/a.pulso": true, "/p/b.pulso": true } });
  const asked = [];
  const hosts = createProjectHosts({ ...world.deps, askSaveBeforeClose: async (p) => { asked.push(p.id); return "cancelar"; } });
  await hosts.open("/p/a.pulso");
  await hosts.open("/p/b.pulso");
  await settle();

  assert.deepEqual(await hosts.confirmQuit({ skipId: "p1" }), { ok: false, cancelado: true });
  assert.deepEqual(asked, ["p2"]);

  await hosts.shutdownAll();
  assert.equal(world.spawned[0].stopped, true);
  assert.equal(hosts.list().length, 0);
});

test("el color y el nombre declarados se leen al abrir y se releen con refresh", async () => {
  const colores = { "/p/a.pulso": "petroleo" };
  const world = createFakeWorld({ colores });
  const hosts = createProjectHosts(world.deps);
  const abierto = await hosts.open("/p/a.pulso");
  assert.equal(abierto.ok, true);
  await settle();
  assert.equal(byPath(hosts, "/p/a.pulso").color, "petroleo");
  assert.equal(byPath(hosts, "/p/a.pulso").nombre, "Estudio petroleo");

  colores["/p/a.pulso"] = "burdeos";
  const r = await hosts.refresh(abierto.id);
  assert.equal(r.ok, true);
  assert.equal(byPath(hosts, "/p/a.pulso").color, "burdeos");
});

test("sin color declarado el proyecto queda con el de la marca", async () => {
  const world = createFakeWorld();
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/b.pulso");
  await settle();
  assert.equal(byPath(hosts, "/p/b.pulso").color, "marino");
});

test("un motor ocupado no se toma por uno sin cambios: se pregunta, y Guardar espera antes de cerrar", async () => {
  const ocupados = new Set();
  const world = createFakeWorld({ ocupados });
  const asked = [];
  let answer = "cancelar";
  const hosts = createProjectHosts({ ...world.deps, askSaveBeforeClose: async (p, contexto) => { asked.push(contexto); return answer; } });
  await hosts.open("/p/a.pulso");
  await settle();
  ocupados.add("/p/a.pulso");

  assert.deepEqual(await hosts.close("p1"), { ok: false, cancelado: true });
  assert.deepEqual(asked, [{ ocupado: true }]);
  assert.equal(world.spawned[0].stopped, false);
  assert.deepEqual(await hosts.confirmQuit(), { ok: false, cancelado: true });

  answer = "guardar";
  assert.deepEqual(await hosts.close("p1"), { ok: true });
  assert.equal(world.calls.filter((c) => c.path === "/api/project/save").length, 1);
  assert.equal(world.spawned[0].stopped, true);
});

test("un proyecto cuyo motor se cayó se cierra sin preguntar", async () => {
  const ocupados = new Set();
  const world = createFakeWorld({ ocupados });
  let asked = 0;
  const hosts = createProjectHosts({ ...world.deps, askSaveBeforeClose: async () => { asked += 1; return "cancelar"; } });
  await hosts.open("/p/a.pulso");
  await settle();
  ocupados.add("/p/a.pulso");
  world.spawned[0].onExit();
  assert.deepEqual(await hosts.close("p1"), { ok: true });
  assert.equal(asked, 0);
});

test("al volver al selector se lee qué proyectos tienen cambios, y se pueden guardar desde ahí", async () => {
  const dirty = {};
  const world = createFakeWorld({ dirty });
  const hosts = createProjectHosts(world.deps);
  await hosts.open("/p/a.pulso");
  await settle();
  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.equal(byPath(hosts, "/p/a.pulso").sinGuardar, false);
  dirty["/p/a.pulso"] = true;
  await hosts.showLobby();
  await settle();
  assert.equal(byPath(hosts, "/p/a.pulso").sinGuardar, true);
  assert.deepEqual(await hosts.save("p1"), { ok: true });
  assert.equal(byPath(hosts, "/p/a.pulso").sinGuardar, false);
});

test("al detenerse el motor del proyecto visible se avisa con su último guardado y sus áreas con cambios", async () => {
  const world = createFakeWorld();
  const avisos = [];
  const hosts = createProjectHosts({ ...world.deps, onEngineLost: (p, perdido) => avisos.push([p.nombre, perdido]) });
  await hosts.open("/p/a.pulso");
  await settle();
  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.equal(hosts.current().id, "p1");
  assert.deepEqual(hosts.anotarGuardado({ guardadoEn: "jue 24 dic, 10:42", sinGuardar: true, cambios: ["Formularios", 7, "Monitoreo"] }), { ok: true });

  world.spawned[0].onExit({ code: 1, signal: null });
  await settle();
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0][1], "Último guardado: jue 24 dic, 10:42. Cambios sin guardar: Formularios, Monitoreo.");
  assert.equal(byPath(hosts, "/p/a.pulso").estado, "error");
  assert.match(byPath(hosts, "/p/a.pulso").error, /Cambios sin guardar: Formularios, Monitoreo\./);

  // Volver a abrir lee el archivo en otro motor y entra al terminar de prepararse.
  const r = await hosts.reopen("p1");
  assert.equal(r.ok, true);
  assert.equal(world.shown.at(-1), null);
  assert.equal(world.spawned.length, 2);
  await settle();
  world.finishJob("/p/a.pulso");
  await world.tick();
  assert.equal(hosts.current().id, r.id);
});

test("un motor detenido fuera de la ventana no interrumpe, y sin resumen no se inventa nada", async () => {
  const world = createFakeWorld();
  let avisos = 0;
  const hosts = createProjectHosts({ ...world.deps, onEngineLost: () => { avisos += 1; } });
  await hosts.open("/p/a.pulso");
  await settle();
  assert.deepEqual(hosts.anotarGuardado({ guardadoEn: "x" }), { ok: false }, "la ventana está en el selector");
  world.spawned[0].onExit({ code: 1, signal: null });
  await settle();
  assert.equal(avisos, 0);
  assert.equal(byPath(hosts, "/p/a.pulso").error, "El motor de este proyecto se detuvo.");
  assert.equal(textoMotorDetenido(null), "");
  assert.equal(textoMotorDetenido({ guardadoEn: "", sinGuardar: false, cambios: [] }), "No había cambios sin guardar.");
});

test("una copia automática queda registrada con la ruta de su archivo original", async () => {
  const world = createFakeWorld({ copias: { "/app/recuperacion/copia_1.pulso": "/p/a.pulso" } });
  const recientes = [];
  const hosts = createProjectHosts({ ...world.deps, recordRecent: (ruta) => recientes.push(ruta) });
  const abierto = await hosts.open("/app/recuperacion/copia_1.pulso");
  await settle();
  assert.equal(abierto.ok, true);
  assert.equal(hosts.list()[0].path, "/p/a.pulso");
  assert.deepEqual(recientes, ["/p/a.pulso"]);
  // Abrir el archivo original enfoca el proyecto ya abierto en vez de abrirlo dos veces.
  assert.equal((await hosts.open("/p/a.pulso")).id, abierto.id);
});
