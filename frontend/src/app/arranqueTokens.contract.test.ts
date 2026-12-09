import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * La pantalla de arranque (BootGate y Lobby) se pinta antes de que cargue la suite, y con ella tokens.css y
 * tipografia.css. Sus hojas solo pueden usar las variables que define boot.css o llevar un valor de respaldo
 * en el `var()`: si no, el navegador las resuelve a nada (texto a 16 px, esquinas rectas, peso 400).
 */
const APP = path.dirname(fileURLToPath(import.meta.url));
const HOJAS_DEL_ARRANQUE = ["boot.css", "selector-proyecto.css", "lobby/lobby.css"];

function sinComentarios(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

const definidas = new Set(
  [...sinComentarios(fs.readFileSync(path.join(APP, "boot.css"), "utf8")).matchAll(/(--pulso-[a-z0-9-]+)\s*:/g)].map(
    (m) => m[1],
  ),
);

describe("hojas del arranque sin tokens de la suite", () => {
  test("boot.css define variables (si deja de casar, no puede quedar verde)", () => {
    expect(definidas.size).toBeGreaterThan(20);
  });

  for (const hoja of HOJAS_DEL_ARRANQUE) {
    test(`${hoja} solo usa variables de boot.css o con respaldo`, () => {
      const css = sinComentarios(fs.readFileSync(path.join(APP, hoja), "utf8"));
      const faltan = [...css.matchAll(/var\((--pulso-[a-z0-9-]+)\s*\)/g)]
        .map((m) => m[1])
        .filter((nombre) => !definidas.has(nombre));
      expect([...new Set(faltan)], "Defínela en boot.css o usa var(--x, respaldo).").toEqual([]);
    });
  }
});
