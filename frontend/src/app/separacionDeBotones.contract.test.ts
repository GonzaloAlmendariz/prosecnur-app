import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (archivo: string) => fs.readFileSync(path.join(SRC, archivo), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Los botones de una barra van a 6 px o más: con 2 o 4 sus bordes se leen como un solo control. */
describe("separación entre botones de una barra", () => {
  it("la pieza común declara 6 px o más y ningún peldaño la reduce", () => {
    expect(Number(/--pulso-chrome-commandbar-gap:\s*(\d+)px/.exec(leer("app/tokens.css"))?.[1])).toBeGreaterThanOrEqual(6);
    const gaps = [...leer("components/chrome.css").matchAll(/pulso-command-bar-zone[^{}]*\{([^}]*)\}/g)].flatMap((m) => /(?:^|[\s;])gap:\s*([^;]+)/.exec(m[1])?.[1] ?? []);
    expect(gaps).toEqual(["var(--pulso-chrome-commandbar-gap)"]);
  });

  it("el Diseño del Dashboard y el encabezado de Experimentos la respetan", () => {
    expect(leer("features/dashboard/tablero/tablero.css")).toMatch(/\.tablero-barra-lienzo-extremo \{[^}]*gap: var\(--pulso-chrome-commandbar-gap\)/);
    expect(leer("features/xlsformEditor/pestanas/pestanas.css")).toMatch(/\.xfp-encabezado__accion \{[^}]*gap: var\(--pulso-space-2\)/);
  });
});
