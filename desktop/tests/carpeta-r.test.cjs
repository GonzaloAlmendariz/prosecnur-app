"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { entornoCarpetaPersonal } = require("../carpeta-r.cjs");

const documentos = () => "C:\\Users\\María\\Documents";

test("en Windows, R recibe la carpeta personal con sus tildes", () => {
  assert.deepEqual(entornoCarpetaPersonal({ platform: "win32", env: {}, documentos }), { R_USER: documentos() });
});

test("una carpeta ya declarada en el equipo se respeta", () => {
  for (const env of [{ R_USER: "D:\\datos" }, { HOME: "D:\\casa" }]) {
    assert.deepEqual(entornoCarpetaPersonal({ platform: "win32", env, documentos }), {});
  }
});

test("fuera de Windows no cambia nada, y sin carpeta Documentos no detiene el arranque", () => {
  assert.deepEqual(entornoCarpetaPersonal({ platform: "darwin", env: {}, documentos }), {});
  const falla = () => { throw new Error("sin carpeta"); };
  assert.deepEqual(entornoCarpetaPersonal({ platform: "win32", env: {}, documentos: falla }), {});
});

test("el arranque de R usa la carpeta y el módulo viaja en el paquete", () => {
  const main = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");
  const lanzador = main.slice(main.indexOf("function launchRProcess("), main.indexOf("function launchRProcess(") + 1200);
  assert.match(lanzador, /\.\.\.entornoCarpetaPersonal\(/);
  const paquete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.ok(paquete.build.files.includes("carpeta-r.cjs"));
});
