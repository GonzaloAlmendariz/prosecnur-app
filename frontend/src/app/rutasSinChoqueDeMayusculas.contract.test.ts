import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * **Ninguna ruta del frontend choca en un disco que no distingue mayúsculas.**
 *
 * El 2026-12-09 main no compilaba en macOS: `DistribucionDeRangos.tsx` convivía con `distribucionDeRangos.ts`, y
 * `import "./DistribucionDeRangos"` resolvía al `.ts` (Vite y tsc prueban `.ts` antes que `.tsx`), así que el build
 * fallaba en IntegerCodificador.tsx. En Linux, donde corre el CI, los dos nombres son distintos y todo pasaba.
 *
 * Choque = dos archivos de la misma carpeta cuyo nombre en minúsculas es igual, o cuyo módulo (el nombre sin la
 * extensión que resuelve un import) es igual en minúsculas.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT_MODULO = /\.(tsx?|jsx?|mjs|cjs)$/;

export function choquesDeMayusculas(nombres: string[]): string[][] {
  const porClave = new Map<string, string[]>();
  for (const nombre of nombres) {
    const claves = new Set([nombre.toLowerCase()]);
    if (EXT_MODULO.test(nombre)) claves.add(`modulo:${nombre.replace(EXT_MODULO, "").toLowerCase()}`);
    for (const clave of claves) porClave.set(clave, [...(porClave.get(clave) ?? []), nombre]);
  }
  return [...porClave.values()].filter((grupo) => grupo.length > 1);
}

function choquesDelArbol(dir: string, rel = ""): string[] {
  const entradas = fs.readdirSync(dir, { withFileTypes: true });
  const fuera = choquesDeMayusculas(entradas.map((e) => e.name)).map((g) => g.map((n) => path.join(rel, n)).join(" con "));
  for (const e of entradas) {
    if (e.isDirectory() && e.name !== "node_modules") fuera.push(...choquesDelArbol(path.join(dir, e.name), path.join(rel, e.name)));
  }
  return fuera;
}

describe("rutas sin choque de mayúsculas", () => {
  test("autoprueba: un componente y su modelo con el mismo nombre chocan", () => {
    expect(choquesDeMayusculas(["Rangos.tsx", "rangos.ts"])).toEqual([["Rangos.tsx", "rangos.ts"]]);
    expect(choquesDeMayusculas(["Rangos.tsx", "rangosModelo.ts", "Rangos.css"])).toEqual([]);
    expect(choquesDeMayusculas(["Leeme.md", "LEEME.md"])).toEqual([["Leeme.md", "LEEME.md"]]);
  });

  test("ninguna carpeta de src tiene dos nombres que macOS confunda", () => {
    expect(choquesDelArbol(SRC)).toEqual([]);
  });
});
