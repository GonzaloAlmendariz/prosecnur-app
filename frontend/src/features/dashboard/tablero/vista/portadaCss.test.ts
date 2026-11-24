/**
 * Titular de la portada (punto 6 de la revisión de la vista de armado): con su interlineado cerrado, los
 * descendentes de la última línea salían de la caja (209 px de contenido en 200) y `ui-quick-check` lo marcaba como
 * desborde vertical. La regla aloja ese saliente con relleno y lo devuelve con un margen negativo igual.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "laminas.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function regla(selector: string): string {
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  return re.exec(hoja)?.[2] ?? "";
}

describe("pista de las barras en la lámina", () => {
  it.each(["editorial", "sala", "acento"])("el estilo %s pone la suya, hecha con su tinta y su papel: no hereda la gris azulada de la interfaz", (estilo) => {
    const r = regla(`.tb-lam[data-estilo="${estilo}"]`);
    expect(r).toMatch(/--tb-pista:\s*color-mix\(in oklab, var\(--(lam-tinta|tb-texto)\)/);
    expect(r).not.toMatch(/#[0-9a-f]{3,6}/i);
  });

  it("la del papel editorial es cálida", () => {
    expect(regla('.tb-lam[data-estilo="editorial"]')).toMatch(/--tb-pista:[^;]*--pulso-warn-accent/);
  });
});

describe("titular de la portada", () => {
  it("aloja los descendentes con relleno y devuelve el mismo espacio con margen negativo", () => {
    const r = regla(".tb-lam-titular.is-portada");
    const relleno = /padding-bottom:\s*([\d.]+)em/.exec(r)?.[1];
    const margen = /margin-bottom:\s*-([\d.]+)em/.exec(r)?.[1];
    expect(Number(relleno)).toBeGreaterThanOrEqual(0.12);
    expect(margen).toBe(relleno);
  });
});
