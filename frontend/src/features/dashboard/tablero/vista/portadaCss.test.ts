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

describe("titular de la portada", () => {
  it("aloja los descendentes con relleno y devuelve el mismo espacio con margen negativo", () => {
    const r = regla(".tb-lam-titular.is-portada");
    const relleno = /padding-bottom:\s*([\d.]+)em/.exec(r)?.[1];
    const margen = /margin-bottom:\s*-([\d.]+)em/.exec(r)?.[1];
    expect(Number(relleno)).toBeGreaterThanOrEqual(0.12);
    expect(margen).toBe(relleno);
  });
});
