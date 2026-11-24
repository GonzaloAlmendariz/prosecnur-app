// Reglas puras del verificador desde el disco: qué petición queda dentro de lo abierto y qué argumentos acepta.
import test from "node:test";
import assert from "node:assert/strict";
import { leerArgumentos, peticionPermitida } from "../verificar-tablero-disco.mjs";

test("en el HTML único solo vale el propio archivo, data: y blob:", () => {
  const op = { html: "/tmp/t/tablero.html" };
  assert.equal(peticionPermitida("file:///tmp/t/tablero.html", op), true);
  assert.equal(peticionPermitida("file:///tmp/t/tablero.html?pagina=p2", op), true);
  assert.equal(peticionPermitida("data:image/png;base64,AAAA", op), true);
  assert.equal(peticionPermitida("blob:null/123", op), true);
  assert.equal(peticionPermitida("file:///tmp/t/datos/x.json", op), false);
  assert.equal(peticionPermitida("https://example.invalid/x.png", op), false);
});

test("en la carpeta vale todo file:// dentro de ella y nada fuera", () => {
  const op = { carpeta: "/tmp/z" };
  assert.equal(peticionPermitida("file:///tmp/z/datos/p1.json", op), true);
  assert.equal(peticionPermitida("file:///tmp/z/../otro/x.js", op), false);
  assert.equal(peticionPermitida("file:///tmp/zz/x.js", op), false);
  assert.equal(peticionPermitida("http://127.0.0.1:8787/api", op), false);
});

test("los argumentos piden una sola entrada y una salida", () => {
  assert.throws(() => leerArgumentos(["--salida", "x"]));
  assert.throws(() => leerArgumentos(["--html", "a.html", "--carpeta", "b", "--salida", "x"]));
  assert.throws(() => leerArgumentos(["--html", "a.html", "--salida", "x", "--navegador", "firefox"]));
  assert.equal(leerArgumentos(["--html", "a.html", "--salida", "x", "--modo", "humo"]).modo, "humo");
});
