// Una corrida de capturas no reinstala el paquete R de la máquina.
//
// Se corre con `node --test scripts/tests/ui-quick-check-no-reinstala.test.mjs`.
//
// `launcher/launch.R` reinstala `prosecnurapp` cuando la fuente es más nueva que lo
// instalado. Tres veces una pila de QA lo disparó sin que nadie lo pidiera (2026-11-12,
// 2026-11-21 y 2026-11-22), con el trabajo a medio editar de otras sesiones. El runner
// pasa PULSO_NO_REINSTALL a la API que levanta, y el lanzador lo respeta.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const leer = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), "utf8");

test("el runner levanta su API con PULSO_NO_REINSTALL", () => {
  const runner = leer("scripts/ui-quick-check.mjs");
  const arranque = runner.slice(runner.indexOf('spawnLogged("Rscript", ["launcher/launch.R"]'));
  assert.ok(arranque.length > 0, "el runner ya no arranca launcher/launch.R: revisar esta prueba");
  const entorno = arranque.slice(0, arranque.indexOf("});"));
  assert.match(entorno, /PULSO_NO_REINSTALL:\s*"1"/);
});

test("el lanzador no reinstala con PULSO_NO_REINSTALL", () => {
  const lanzador = leer("launcher/launch.R");
  assert.match(lanzador, /no_reinstall <- tolower\(Sys\.getenv\("PULSO_NO_REINSTALL"/);
  const instala = lanzador.indexOf("utils::install.packages(");
  assert.ok(instala > 0, "el lanzador ya no instala: revisar esta prueba");
  const guarda = lanzador.lastIndexOf("if (!packaged_runtime && !no_reinstall) local({", instala);
  assert.ok(guarda > 0, "la instalación quedó fuera de la guarda de PULSO_NO_REINSTALL");
  // Entre la guarda y la instalación no se cierra el bloque.
  assert.ok(!lanzador.slice(guarda, instala).includes("\n})"), "la instalación quedó fuera del bloque guardado");
});
