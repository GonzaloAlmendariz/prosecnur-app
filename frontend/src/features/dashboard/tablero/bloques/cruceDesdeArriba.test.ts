/**
 * El cruce de una página se lee desde arriba, como una tabla (prueba con un estudio real, D11): estirado por su vecino de
 * fila, su contenido de 200 px quedaba centrado en un marco de 566. happy-dom no calcula geometría: aquí se fija la regla
 * y la captura del barrido la mide.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = readFileSync(path.join(aqui, "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("el cruce en la página", () => {
  it("su cuerpo no lleva los separadores que centran ni margen automático arriba", () => {
    // Vale para el bloque Cruce y para la escala, con cruce o sin él.
    const sel = String.raw`\.tb-bloque:is\(\[data-tipo="cruce"\], \[data-tipo="escala"\]\)`;
    expect(hoja).toMatch(new RegExp(`${sel} > \\.tb-bloque-cuerpo::before,\\s*:where\\(\\.tb-celda, \\.tablero-celda-contenido\\) ${sel} > \\.tb-bloque-cuerpo:not\\(\\[data-quedan\\]\\)::after \\{ content: none; \\}`));
    const regla = /:where\(\.tb-celda, \.tablero-celda-contenido\) \.tb-cruce \{([^}]*)\}/.exec(hoja)?.[1] ?? "";
    expect(regla).toMatch(/margin-block:\s*0 auto;/);
    expect(regla).not.toMatch(/margin-block:\s*auto;/);
  });
});
