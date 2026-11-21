/**
 * Reglas de la hoja de la superficie publicada que happy-dom no aplica y que
 * el QA visual de la etapa E1 encontró rotas.
 *
 * - Hallazgo 3 (C2): las filas de un bloque de barras se estiraban para
 *   igualar el alto del vecino de fila. El bloque puede igualar su marco, pero
 *   las filas quedan compactas y arriba.
 * - Hallazgo 4: el título del bloque es el enunciado completo, recortado a
 *   dos líneas por CSS.
 * - Hallazgo 9: la barra de filtros queda fija arriba en todos los anchos.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8");

/** Cuerpo de la primera regla cuyo selector es exactamente `selector`. */
function regla(selector: string): string {
  const sinComentarios = hoja.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  const m = re.exec(sinComentarios);
  if (!m) throw new Error(`sin regla ${selector}`);
  return m[2];
}

describe("hoja de los bloques", () => {
  it("las filas de barras no se reparten el alto del bloque", () => {
    const r = regla(".tb-barras");
    expect(r).toMatch(/align-content:\s*start/);
    expect(r).not.toMatch(/align-content:\s*(stretch|space-)/);
    expect(r).not.toMatch(/max-height/);
    expect(r).toMatch(/grid-auto-rows:\s*min-content/);
  });

  it("no parte palabras con guion en bloques estrechos (QA E2, m7)", () => {
    expect(hoja).not.toMatch(/hyphens:\s*auto/);
    expect(regla(".tb-barra-rot")).toMatch(/hyphens:\s*manual/);
  });

  it("el título se recorta a dos líneas", () => {
    expect(regla(".tb-bloque-titulo")).toMatch(/-webkit-line-clamp:\s*2/);
  });

  it("la barra de filtros es fija arriba sin depender del ancho", () => {
    const r = regla(".tb-filtros");
    expect(r).toMatch(/position:\s*sticky/);
    expect(r).toMatch(/top:\s*0/);
    expect(hoja).not.toMatch(/@media[^{]*\{[^}]*\.tb-filtros\s*\{[^}]*position:\s*(static|relative)/);
  });
});
