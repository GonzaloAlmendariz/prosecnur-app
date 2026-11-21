import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Un bloque recibe su resultado por props y no lee ningún store** (ADR 0151,
 * Cumplimiento; plan de construcción §3.5).
 *
 * Los componentes de `tablero/bloques/` y de `tablero/vista/` los comparten el
 * editor, la vista previa y el visor publicado, que no tiene stores. Ninguno
 * importa zustand ni un archivo de `tablero/estado/` (o con nombre de store), y
 * ninguno llama a un hook `use…Store(`. Entra antes que el primer bloque.
 */

const TABLERO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CARPETAS = ["bloques", "vista"] as const;

const IMPORT = /\b(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
const LLAMADA = /\buse[A-Z]\w*Store\s*\(/g;

export function storesDe(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const imports = [...sin.matchAll(IMPORT)]
    .map((m) => m[1] ?? m[2])
    .filter((s) => s === "zustand" || s.startsWith("zustand/") || /(?:^|\/)estado\//.test(s) || /(?:^|\/)(?:\w*Store|store)(?:\.tsx?)?$/.test(s));
  const llamadas = [...sin.matchAll(LLAMADA)].map((m) => m[0].replace(/\s*\($/, "()"));
  return [...imports, ...llamadas];
}

function archivos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(completo);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [completo] : [];
  });
}

describe("bloques y vista sin store", () => {
  it("el detector reconoce lo que prohíbe (no es un guard que no guarda)", () => {
    expect(storesDe('import { create } from "zustand";')).toEqual(["zustand"]);
    expect(storesDe('import { useLectorStore } from "../estado/useLectorStore";\nconst f = useLectorStore((s) => s.filtro);')).toEqual([
      "../estado/useLectorStore",
      "useLectorStore()",
    ]);
    expect(storesDe('import { store } from "../../store";')).toEqual(["../../store"]);
    expect(storesDe('import type { BloqueProps } from "../modelo/contratoVista";')).toEqual([]);
    expect(storesDe("// useTableroStore( en un comentario no cuenta")).toEqual([]);
  });

  // Centinela: bloques/ y vista/ aún están vacías; el barrido y su filtro sí encuentran archivos donde los hay.
  it("el barrido encuentra archivos y bloques/ y vista/ cuelgan de tablero/", () => {
    expect(archivos(path.join(TABLERO, "modelo")).length).toBeGreaterThan(3);
    expect(existsSync(path.join(TABLERO, "superficiePublicada.ts"))).toBe(true);
  });

  it("ningún archivo de bloques/ ni de vista/ lee un store", () => {
    const hallazgos = CARPETAS.flatMap((c) =>
      archivos(path.join(TABLERO, c)).flatMap((f) =>
        storesDe(readFileSync(f, "utf8")).map((x) => `${path.relative(TABLERO, f).split(path.sep).join("/")}: ${x}`),
      ),
    );
    expect(hallazgos, "Un bloque recibe resultado y aspecto por props (BloqueProps, modelo/contratoVista.ts).").toEqual([]);
  });
});
