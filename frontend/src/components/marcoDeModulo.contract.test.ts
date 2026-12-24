import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");
/** Declaraciones de todas las reglas con ese selector exacto. */
const reglas = (css: string, selector: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, s]) => s.split(",").some((x) => x.trim() === selector))
    .map(([, , cuerpo]) => cuerpo);

describe("marco común de los módulos", () => {
  it("la separación entre la barra y el contenido sale de una sola medida", () => {
    const tema = leer("app/theme.css");
    expect(reglas(tema, ".pulso-page-frame").join()).toContain("gap: var(--marco-separacion)");
    expect(reglas(tema, ".pulso-page-frame--compact").join()).not.toContain("gap");
    expect(reglas(tema, ".pulso-xlsform-frame .pulso-page-frame-body").join()).not.toContain("padding");
    expect(reglas(leer("features/monitoreo/profiles/profilePage.css"), ".mon-profile-page").join()).toContain("gap: var(--marco-separacion)");
  });

  it("ningún módulo corre la barra con relleno propio", () => {
    const calculo = leer("features/calcMuestra/calcMuestra.css");
    expect(reglas(calculo, ".cmv2-frame .pulso-page-frame-chrome").join()).not.toContain("padding");
    expect(reglas(calculo, ".cmv2-frame.pulso-page-frame").join()).not.toMatch(/(^|[\s;])gap: var/);
  });

  it("el título de la vista usa la misma sangría en cada módulo", () => {
    for (const rel of [
      "features/xlsformEditor/styles/xf-pestanas.css",
      "features/calcMuestra/calcMuestra.css",
      "features/monitoreo/profiles/aulas/aulasMonitoreo.css",
      "features/graficos/graficosPestanas.css",
    ]) expect(leer(rel), rel).toContain("var(--marco-aire-titulo)");
  });
});
