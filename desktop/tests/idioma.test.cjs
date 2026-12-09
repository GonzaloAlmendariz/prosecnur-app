"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const fuente = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");

test("la ventana arranca en español del Perú, antes de ready", () => {
  const cambio = fuente.indexOf('app.commandLine.appendSwitch("lang", "es-PE")');
  const listo = fuente.indexOf("app.whenReady()");
  assert.ok(cambio > -1, "falta el switch lang=es-PE en main.cjs");
  assert.ok(listo > -1);
  assert.ok(cambio < listo, "el switch lang tiene que ir antes de app.whenReady()");
});
