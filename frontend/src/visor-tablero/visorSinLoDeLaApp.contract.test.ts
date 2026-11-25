import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **El visor no carga lo que solo usa la app** (revisión de contratos, K7; recorte de `compatibles`).
 *
 * La sala de Presentar es la misma en la app y en el tablero publicado (`vista/SalaEnVivo.tsx`). Lo que solo la app
 * ofrece, porque solo ella tiene motor y documento, llega inyectado desde `vista/EscenarioConVivo.tsx`
 * (`vista/piezasDeLaApp.tsx`): el menú de una opción, la tarjeta de diferencias abierta en vivo, la pregunta de declarar
 * un filtro y "Guardar como escena". La fábrica del gráfico traído de Diseño llega desde `estado/graficoTraido.ts`.
 *
 * Aquí se sigue el cierre de importaciones de valor del visor desde `main.tsx` (un `import type` no cuenta: no llega al
 * compilado) y se comprueba que esos archivos no están en él y que la sala compartida no escribe los textos de guardar.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "..");
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");

const sinComentarios = (fuente: string) => fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** Los especificadores que llegan al compilado: importaciones de valor y de efecto, sin las de solo tipos. */
export function especificadoresDeValor(fuente: string): string[] {
  const sin = sinComentarios(fuente);
  const out: string[] = [];
  for (const m of sin.matchAll(/\b(?:import|export)\s+(type\s+)?([^;'"]*?)\sfrom\s*["']([^"']+)["']/g)) {
    if (m[1]) continue;
    const llaves = /\{([^}]*)\}/.exec(m[2]);
    const fuera = m[2].replace(/\{[^}]*\}/, "").replace(/,/g, "").trim();
    const nombres = llaves ? llaves[1].split(",").map((x) => x.trim()).filter(Boolean) : [];
    if (llaves && !fuera && nombres.length > 0 && nombres.every((x) => x.startsWith("type "))) continue;
    out.push(m[3]);
  }
  for (const m of sin.matchAll(/\bimport\s*["']([^"']+)["']/g)) out.push(m[1]);
  return out;
}

function resolver(desde: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  const base = path.resolve(path.dirname(desde), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Los archivos de código que el visor alcanza por valor desde su entrada, con su fuente. */
function cierreDelVisor(): Map<string, string> {
  const vistos = new Map<string, string>();
  const cola = [path.join(AQUI, "main.tsx")];
  while (cola.length) {
    const f = cola.pop() as string;
    if (vistos.has(f) || !/\.tsx?$/.test(f)) continue;
    const fuente = readFileSync(f, "utf8");
    vistos.set(f, fuente);
    for (const s of especificadoresDeValor(fuente)) {
      const r = resolver(f, s);
      if (r && !vistos.has(r)) cola.push(r);
    }
  }
  return vistos;
}

const cierre = cierreDelVisor();
const enElCierre = [...cierre.keys()].map(rel);

/** Lo que solo la app trae a la sala: ninguno de estos archivos llega al visor. */
const SOLO_DE_LA_APP = [
  "features/dashboard/tablero/vista/piezasDeLaApp.tsx",
  "features/dashboard/tablero/vista/EscenarioConVivo.tsx",
  "features/dashboard/tablero/vista/BuscadorEnVivo.tsx",
  "features/dashboard/tablero/vista/respuestas/Respuestas.tsx",
  "features/dashboard/tablero/estado/graficoTraido.ts",
  "features/dashboard/tablero/modelo/compatibles.ts",
];

/** Los textos de guardar una escena: en la sala compartida y en el visor no se escriben; llegan con las piezas de la app. */
const TEXTOS_DE_GUARDAR = ["Guardar como escena", "Declarar y guardar"];
const SALA_COMPARTIDA = (f: string) =>
  f.startsWith("visor-tablero/") ||
  f === "features/dashboard/tablero/vista/SalaEnVivo.tsx" ||
  f === "features/dashboard/tablero/vista/BarraDeSala.tsx" ||
  f === "features/dashboard/tablero/vista/Presentacion.tsx" ||
  f.startsWith("features/dashboard/tablero/vista/esfera/");

describe("el visor sin lo que solo usa la app", () => {
  it("el cierre se sigue de verdad (centinela): llega a la sala y a la esfera, y no cuenta un import de solo tipos", () => {
    expect(enElCierre.length).toBeGreaterThan(100);
    expect(enElCierre).toEqual(expect.arrayContaining(["visor-tablero/VisorApp.tsx", "features/dashboard/tablero/vista/SalaEnVivo.tsx", "features/dashboard/tablero/vista/esfera/MenuDeEsfera.tsx"]));
    expect(especificadoresDeValor('import type { A } from "./a";\nimport { type B, type C } from "./b";\nimport { type D, e } from "./c";\nimport "./d.css";\nexport { f } from "./e";')).toEqual(["./c", "./e", "./d.css"]);
  });

  it("el detector de textos reconoce lo que prohíbe: las piezas de la app sí escriben el nombre de guardar", () => {
    const piezas = sinComentarios(readFileSync(path.join(SRC, "features/dashboard/tablero/vista/piezasDeLaApp.tsx"), "utf8"));
    for (const t of TEXTOS_DE_GUARDAR) expect(piezas.includes(t), t).toBe(true);
  });

  it("ningún archivo que solo usa la app está en el cierre del visor", () => {
    for (const f of SOLO_DE_LA_APP) expect(existsSync(path.join(SRC, f)), `${f} existe`).toBe(true);
    expect(enElCierre.filter((f) => SOLO_DE_LA_APP.includes(f))).toEqual([]);
  });

  it("la sala compartida y el visor no escriben los textos de guardar una escena", () => {
    const hallazgos = [...cierre.entries()].flatMap(([f, fuente]) => {
      const r = rel(f);
      if (!SALA_COMPARTIDA(r)) return [];
      const sin = sinComentarios(fuente);
      return TEXTOS_DE_GUARDAR.filter((t) => sin.includes(t)).map((t) => `${r}: "${t}"`);
    });
    expect(hallazgos).toEqual([]);
  });
});
