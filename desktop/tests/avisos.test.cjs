"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { crearAvisos, recienListos, rutaInterna } = require("../avisos.cjs");

function montar({ enfocada = false, activos = true } = {}) {
  const avisos = [];
  class Notification {
    constructor(opciones) { this.opciones = opciones; this.oyentes = {}; avisos.push(this); }
    on(evento, fn) { this.oyentes[evento] = fn; }
    show() { this.mostrado = true; }
    static isSupported() { return true; }
  }
  const enviado = [];
  const win = {
    isDestroyed: () => false, isFocused: () => enfocada, isMinimized: () => false, show() {}, focus() { this.alFrente = true; },
    setProgressBar(v) { this.progreso = v; }, webContents: { send: (...a) => enviado.push(a) },
  };
  return { avisos, enviado, win, servicio: crearAvisos({ Notification, ventana: () => win, activos: () => activos }) };
}

test("el aviso lleva la tarea y el estudio, y al pulsarlo abre la vista del resultado", () => {
  const { avisos, enviado, win, servicio } = montar();
  assert.equal(servicio.tareaTerminada({ tarea: "Informe listo", estudio: "Encuesta 2026", ruta: "/graficos?pestana=salida", casos: 420 }), true);
  assert.deepEqual(avisos[0].opciones, { title: "Informe listo", body: "Encuesta 2026" });
  avisos[0].oyentes.click();
  assert.equal(win.alFrente, true);
  assert.deepEqual(enviado, [["avisos:abrir", "/graficos?pestana=salida"]]);
});

test("con la app a la vista o los avisos apagados no se avisa", () => {
  assert.equal(montar({ enfocada: true }).servicio.tareaTerminada({ tarea: "Informe listo" }), false);
  assert.equal(montar({ activos: false }).servicio.tareaTerminada({ tarea: "Informe listo" }), false);
});

test("una dirección de fuera de la app no se abre", () => {
  for (const ruta of ["https://ejemplo.org", "//ejemplo.org", "/\\ejemplo.org", "javascript:1", null]) assert.equal(rutaInterna(ruta), null);
});

test("el icono muestra el avance y se limpia al terminar", () => {
  const { win, servicio } = montar();
  servicio.avance(0.4); assert.equal(win.progreso, 0.4);
  servicio.avance(-1); assert.equal(win.progreso, 2);
  servicio.avance(null); assert.equal(win.progreso, -1);
});

test("un proyecto se avisa al pasar a listo, no por estar listo al abrir la app", () => {
  assert.deepEqual(recienListos([], [{ id: "a", estado: "listo" }]), []);
  assert.deepEqual(recienListos([{ id: "a", estado: "preparando" }], [{ id: "a", estado: "listo" }]).map((p) => p.id), ["a"]);
});
