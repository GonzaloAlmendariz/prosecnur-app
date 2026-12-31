"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { crearPreferencias, normalizarTamano, TAMANOS_DE_INTERFAZ } = require("../preferencias.cjs");

function directorioTemporal() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "prosecnur-preferencias-"));
}

test("sin archivo, el tamaño de la interfaz es 100 %", () => {
  const preferencias = crearPreferencias(directorioTemporal());
  assert.deepEqual(preferencias.leer(), { tamanoInterfaz: 1, avisosDelSistema: true });
});

test("el tamaño elegido se guarda y se vuelve a leer desde otra instancia", () => {
  const dir = directorioTemporal();
  crearPreferencias(dir).guardar({ tamanoInterfaz: 1.1 });
  assert.equal(crearPreferencias(dir).leer().tamanoInterfaz, 1.1);
});

test("un valor fuera de la lista va al tamaño ofrecido más cercano", () => {
  assert.equal(normalizarTamano(1.3), 1.25);
  assert.equal(normalizarTamano(0.5), 0.9);
  assert.equal(normalizarTamano("1.1"), 1.1);
  assert.equal(normalizarTamano("abc"), 1);
  assert.equal(normalizarTamano(-2), 1);
  assert.deepEqual([...TAMANOS_DE_INTERFAZ], [0.9, 1, 1.1, 1.25]);
});

test("un archivo dañado no rompe la lectura", () => {
  const dir = directorioTemporal();
  fs.writeFileSync(path.join(dir, "preferencias.json"), "{no es json");
  assert.deepEqual(crearPreferencias(dir).leer(), { tamanoInterfaz: 1, avisosDelSistema: true });
});

test("apagar los avisos del sistema no toca el tamaño elegido", () => {
  const dir = directorioTemporal();
  crearPreferencias(dir).guardar({ tamanoInterfaz: 1.1 });
  crearPreferencias(dir).guardar({ avisosDelSistema: false });
  assert.deepEqual(crearPreferencias(dir).leer(), { tamanoInterfaz: 1.1, avisosDelSistema: false });
});

test("main.cjs aplica el tamaño guardado a cada página que carga la ventana", () => {
  const fuente = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");
  assert.match(fuente, /did-finish-load[\s\S]{0,200}setZoomFactor\(preferencias\.leer\(\)\.tamanoInterfaz\)/);
  assert.match(fuente, /trustedHandle\("ventana:fijarTamano"/);
  const preload = fs.readFileSync(path.join(__dirname, "..", "preload.cjs"), "utf8");
  assert.match(preload, /ventana:fijarTamano/);
  assert.match(preload, /ventana:tamano/);
});
