// El "presionar" global de los botones (app/movimiento.css) escala con `transform` al estar `:active`. En un elemento
// SVG el escalado parte del origen del lienzo: una flecha del Mapa se corría hacia un lado al mantener el clic, el
// clic caía en el fondo y el panel de la condición no se abría (Gonzalo, 2026-12-02). Mata: quitar la excepción del
// lienzo mientras la regla global siga escalando botones.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => readFileSync(path.resolve(aqui, rel), "utf8");

describe("presionar dentro del lienzo del Mapa", () => {
  test("si la regla global escala los botones al presionar, el lienzo lo anula", () => {
    const global = leer("../../../app/movimiento.css");
    const escalaBotones = /\[role="button"\][^{]*:active\s*\{\s*transform:\s*scale/.test(global);
    const mapa = leer("../styles/xf-graph/01-movido-desde-app-theme-css-r.css");
    const anula = /\.pulso-graph-svg \[role="button"\]:active\s*\{\s*transform:\s*none/.test(mapa);
    expect(escalaBotones && !anula).toBe(false);
  });
});
