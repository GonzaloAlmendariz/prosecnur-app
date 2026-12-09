import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfigFromFile } from "vite";
import { describe, expect, test } from "vitest";

/**
 * **KaTeX no viaja en el arranque.**
 *
 * `components/Math.tsx` (el envoltorio de KaTeX que usa Cálculo de muestra) vivía en `src/components/`, y la regla de
 * `manualChunks` mete todo `src/components/` en app-core, que index.html carga de forma estática. Resultado: los
 * ~600 kB de KaTeX (148 kB comprimidos) se descargaban y evaluaban al abrir la app, en cualquier módulo (medido el
 * 2026-12-09: el arranque bajó de 2.23 MB a 1.94 MB de JS y CSS).
 *
 * El contrato recorre las importaciones estáticas desde cada módulo de app-core, atravesando los módulos sin chunk
 * propio (Rollup los pega al chunk de quien los importa), y falla si alguno importa `katex`.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAIZ = path.resolve(SRC, "..");
const IMPORTA_KATEX = /^\s*import\s+(?!type\b)[^;]*?from\s+["']katex(?:\/[^"']*)?["']|^\s*import\s+["']katex/m;

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === "node_modules") return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(p);
    if (!/\.(ts|tsx)$/.test(e.name) || /\.test\.tsx?$/.test(e.name) || e.name.endsWith(".d.ts")) return [];
    return [p];
  });
}

// Mismo grafo que chunksSinCiclos.contract.test.ts (importarlo de ahí duplicaría sus tests en esta suite).
const IMPORT = /^\s*(import|export)\s+(?!type\b)([^;]*?)\s+from\s+["']([^"']+)["']/gms;

function grafoDeModulos(lista: string[]): Map<string, Set<string>> {
  const conjunto = new Set(lista);
  const g = new Map<string, Set<string>>();
  for (const f of lista) {
    const salidas = new Set<string>();
    for (const [, verbo, cuerpo, spec] of fs.readFileSync(f, "utf8").matchAll(IMPORT)) {
      if (!spec.startsWith(".")) continue;
      if (verbo === "export" && !/^\s*[{*]/.test(cuerpo)) continue;
      const nombres = cuerpo.trim().startsWith("{") ? cuerpo.replace(/[{}]/g, "").split(",").map((x) => x.trim()).filter(Boolean) : [];
      if (nombres.length && nombres.every((x) => x.startsWith("type "))) continue;
      const base = path.resolve(path.dirname(f), spec);
      const destino = [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx"), base].find((c) => conjunto.has(c));
      if (destino) salidas.add(destino);
    }
    g.set(f, salidas);
  }
  return g;
}

async function chunkDeReal(): Promise<(id: string) => string | null | undefined> {
  const cargado = await loadConfigFromFile({ command: "build", mode: "development" }, path.join(RAIZ, "vite.config.ts"), RAIZ, "silent");
  const salida = cargado?.config.build?.rollupOptions?.output;
  const mc = (Array.isArray(salida) ? salida[0] : salida)?.manualChunks;
  if (typeof mc !== "function") throw new Error("vite.config.ts no expone manualChunks como función");
  return (id) => (mc as (id: string, meta: unknown) => string | null | undefined)(id, { getModuleInfo: () => null, getModuleIds: () => [][Symbol.iterator]() });
}

/** Caminos app-core → … → módulo que importa katex, pasando sólo por módulos sin chunk con nombre. */
export function caminosAKatex(
  g: Map<string, Set<string>>,
  chunkDe: (id: string) => string | null | undefined,
  importaKatex: (f: string) => boolean,
): string[] {
  const hallazgos: string[] = [];
  for (const inicio of g.keys()) {
    if (chunkDe(inicio) !== "app-core") continue;
    const visto = new Set([inicio]);
    const cola: Array<[string, string[]]> = [[inicio, [inicio]]];
    while (cola.length) {
      const [actual, camino] = cola.shift()!;
      if (importaKatex(actual)) {
        hallazgos.push(camino.map((p) => path.relative(SRC, p)).join(" -> "));
        continue;
      }
      for (const sig of g.get(actual) ?? []) {
        if (visto.has(sig)) continue;
        const c = chunkDe(sig);
        if (c && c !== "app-core") continue;
        visto.add(sig);
        cola.push([sig, [...camino, sig]]);
      }
    }
  }
  return hallazgos;
}

describe("arranque sin KaTeX", () => {
  test("centinela: un componente de app-core que importa katex se detecta", () => {
    const a = path.join(SRC, "components/A.tsx");
    const m = path.join(SRC, "components/Math.tsx");
    const g = new Map([[a, new Set([m])], [m, new Set<string>()]]);
    const conRegla = (id: string) => (id.endsWith("/Math.tsx") ? undefined : "app-core");
    expect(caminosAKatex(g, conRegla, (f) => f === m)).toHaveLength(1);
    expect(caminosAKatex(g, () => "app-core", (f) => f === m)).toHaveLength(2);
  });

  test("ningún módulo de app-core llega a katex", async () => {
    const chunkDe = await chunkDeReal();
    const lista = archivos(SRC);
    const g = grafoDeModulos(lista);
    const fuente = new Map(lista.map((f) => [f, fs.readFileSync(f, "utf8")]));
    const conKatex = (f: string) => IMPORTA_KATEX.test(fuente.get(f) ?? "");
    expect(lista.some(conKatex)).toBe(true);
    expect(caminosAKatex(g, chunkDe, conKatex)).toEqual([]);
  }, 30_000);
});
