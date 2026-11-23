import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **El arnés solo se usa en páginas de prueba y en tests.**
 *
 * `tablero/arnes/**` calcula cifras con microdatos sintéticos. Un archivo de producto que lo importe
 * pondría esas cifras donde van las del estudio. Fuera del propio arnés, solo un `*.test.ts(x)` puede importarlo.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const ARNES = "features/dashboard/tablero/arnes";

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : archivos(completo);
    return /\.(ts|tsx)$/.test(e.name) ? [completo] : [];
  });
}

/** Especificadores de import, export-from e import dinámico. */
function especificadores(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const patrones = [/\b(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']/g, /\bimport\s*["']([^"']+)["']/g, /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g];
  return patrones.flatMap((re) => [...sin.matchAll(re)].map((m) => m[1]));
}

const esTest = (rel: string): boolean => /\.test\.tsx?$/.test(rel);
const dentroDelArnes = (rel: string): boolean => rel === ARNES || rel.startsWith(`${ARNES}/`);

/** Importadores de producto que apuntan al arnés. `fuentes` permite probar el contrato con un archivo de ejemplo. */
export function importadoresDelArnes(fuentes: ReadonlyMap<string, string>): string[] {
  const malos: string[] = [];
  for (const [rel, texto] of fuentes) {
    if (esTest(rel) || dentroDelArnes(rel)) continue;
    const apunta = especificadores(texto).some((spec) => {
      if (!spec.startsWith(".")) return false;
      return dentroDelArnes(path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec)));
    });
    if (apunta) malos.push(rel);
  }
  return malos;
}

describe("el arnés solo entra por páginas de prueba y tests", () => {
  it("ningún archivo de producto importa tablero/arnes", () => {
    const fuentes = new Map(archivos(SRC).map((f) => [path.relative(SRC, f).split(path.sep).join("/"), readFileSync(f, "utf8")]));
    expect(fuentes.size).toBeGreaterThan(100);
    expect(importadoresDelArnes(fuentes)).toEqual([]);
  }, 30_000);

  it("el contrato se pone rojo con un import de producto al arnés y deja pasar tests y el propio arnés", () => {
    const fuentes = new Map([
      ["features/dashboard/tablero/vista/Visor.tsx", 'import { TABLERO_VIVO } from "../arnes/vivoDelArnes";'],
      ["features/otro/Pagina.tsx", 'const m = await import("../dashboard/tablero/arnes/datosDelArnes");'],
      ["features/dashboard/tablero/modelo/x.test.ts", 'import { A } from "../arnes/vivoDelArnes";'],
      ["features/dashboard/tablero/arnes/arnes.tsx", 'import { A } from "./vivoDelArnes";'],
    ]);
    expect(importadoresDelArnes(fuentes)).toEqual(["features/dashboard/tablero/vista/Visor.tsx", "features/otro/Pagina.tsx"]);
  });
});
