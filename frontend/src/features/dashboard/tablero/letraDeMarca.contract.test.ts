/**
 * Letra de marca en el tablero y su versión publicada (pedido de Gonzalo del 2026-11-24, "Sí, con revisión"): titulares,
 * citas y textos de las láminas van en la familia del sistema, la de la interfaz, sin serifa ni ancho fijo. Es la regla del
 * prototipo de comparar gráficos (`probar-tipografia.cjs`) llevada a las hojas de `tablero/` y `visor-tablero/`.
 *
 * Una familia declarada solo puede ser `inherit`, la variable del titular (`--lam-tit-fam`, que vale `inherit`) o la pila de
 * marca escrita entera.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const RAICES = ["features/dashboard/tablero", "visor-tablero"];
const MARCA = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const PERMITIDAS = new Set(["inherit", "var(--lam-tit-fam)", "var(--lam-tit-fam, inherit)", MARCA]);
const VETADAS = /Iowan|Palatino|Georgia|Garamond|Times|Cambria|Baskerville|Didot|Book Antiqua|monospace|Menlo|Consolas|Courier|SFMono|@font-face|fonts\.googleapis/i;

/** Hallazgos de una hoja: familias fuera de la marca y la variable del titular con otro valor. */
export function hallazgosDeLetra(archivo: string, css: string): string[] {
  const mal: string[] = [];
  css
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .split("\n")
    .forEach((linea, i) => {
      const lugar = `${archivo}:${i + 1}`;
      const v = linea.replace(/sans-serif/g, "").match(VETADAS) ?? linea.replace(/sans-serif/g, "").match(/\bserif\b/);
      if (v) mal.push(`${lugar} familia vetada "${v[0]}"`);
      for (const m of linea.matchAll(/font-family:\s*([^;}]+)/g)) if (!PERMITIDAS.has(m[1].trim())) mal.push(`${lugar} font-family "${m[1].trim()}"`);
      for (const m of linea.matchAll(/--lam-tit-fam:\s*([^;}]+)/g)) if (m[1].trim() !== "inherit") mal.push(`${lugar} --lam-tit-fam "${m[1].trim()}"`);
      for (const m of linea.matchAll(/\bfont:\s*([^;}]+)/g)) if (!/^inherit$/.test(m[1].trim())) mal.push(`${lugar} atajo font "${m[1].trim()}"`);
    });
  return mal;
}

function hojas(): { archivo: string; css: string }[] {
  const out: { archivo: string; css: string }[] = [];
  const recorrer = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const completo = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(completo);
      else if (/\.(css|html)$/.test(e.name)) out.push({ archivo: path.relative(SRC, completo), css: fs.readFileSync(completo, "utf8") });
    }
  };
  for (const r of RAICES) recorrer(path.join(SRC, r));
  return out;
}

describe("letra de marca en el tablero", () => {
  it("ninguna hoja del tablero ni del publicado declara otra familia", () => {
    const todas = hojas();
    // Verde por conformidad: la revisión recorrió las hojas de las láminas y encontró la variable del titular.
    expect(todas.map((h) => h.archivo)).toEqual(expect.arrayContaining(["features/dashboard/tablero/vista/laminas.css", "features/dashboard/tablero/escenas/escenario.css", "features/dashboard/tablero/vista/lectura.css"]));
    expect(todas.some((h) => /--lam-tit-fam:\s*inherit/.test(h.css))).toBe(true);
    expect(todas.flatMap((h) => hallazgosDeLetra(h.archivo, h.css))).toEqual([]);
  });

  it.each([
    ["serifa en un titular", '.x { font-family: "Iowan Old Style", Georgia, serif; }'],
    ["serifa sola", ".x { font-family: serif; }"],
    ["ancho fijo", ".x { font-family: ui-monospace, Menlo, monospace; }"],
    ["otra sin serifa", ".x { font-family: Inter, sans-serif; }"],
    ["variable del titular con serifa", ".x { --lam-tit-fam: var(--lam-serifa); }"],
    ["atajo font", ".x { font: 600 16px system-ui; }"],
    ["fuente externa", '@import url("https://fonts.googleapis.com/css2");'],
  ])("ve la mutación: %s", (_, css) => {
    expect(hallazgosDeLetra("mutacion.css", css).length).toBeGreaterThan(0);
  });

  it("deja pasar la marca, inherit y la variable del titular", () => {
    expect(hallazgosDeLetra("bien.css", `.a { font-family: ${MARCA}; } .b { font-family: inherit; } .c { font-family: var(--lam-tit-fam); --lam-tit-fam: inherit; } /* sin serifa */`)).toEqual([]);
  });
});
