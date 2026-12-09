import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SUPERFICIE_PUBLICADA } from "../superficiePublicada";

/**
 * **La superficie publicada no importa la app** (ADR 0151 §11).
 *
 * Los bloques, la vista y el visor viajan en el paquete publicado, que se compila
 * aparte y no lleva la app. Ningún archivo de `SUPERFICIE_PUBLICADA` importa
 * `src/api`, `src/lib`, `src/components` ni un store (zustand o un archivo de
 * `tablero/estado/`). Es lo que compensa su exención de `tablasDelKit` y
 * `cajasPropias`: entra antes que el primer bloque, con las carpetas todavía vacías.
 *
 * Cuenta también los `import type`: el visor no compila contra la app.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const PROHIBIDAS = ["api/", "lib/", "components/"] as const;
/**
 * Única pieza de lib/ que viaja: `lib/teclado.ts` no importa nada y es donde vive el «⌘» de cada sistema
 * (contrato `lib/teclado.contract.test.ts`). El lector la usa para rotular sus atajos igual que la app.
 */
const LIB_PUBLICABLE = ["lib/teclado"];

/** Especificadores de import, export-from, import dinámico e import de efecto. */
export function especificadores(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const patrones = [
    /\b(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  return patrones.flatMap((re) => [...sin.matchAll(re)].map((m) => m[1]));
}

/** Motivo por el que un import desde `desde` (ruta relativa a src) está prohibido, o `null`. */
export function motivoProhibido(desde: string, spec: string): string | null {
  if (spec === "zustand" || spec.startsWith("zustand/")) return "store (zustand)";
  if (!spec.startsWith(".")) return null;
  const destino = path.posix.normalize(path.posix.join(path.posix.dirname(desde), spec));
  if (LIB_PUBLICABLE.includes(destino.replace(/\.tsx?$/, ""))) return null;
  const carpeta = PROHIBIDAS.find((p) => destino.startsWith(p));
  if (carpeta) return `src/${carpeta.slice(0, -1)}`;
  if (destino.startsWith("features/dashboard/tablero/estado/") || /(?:^|\/)(?:\w*Store|store)(?:\.tsx?)?$/.test(destino)) {
    return "store";
  }
  return null;
}

function archivos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(completo);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [completo] : [];
  });
}

const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");

describe("superficie publicada sin la app", () => {
  it("el detector reconoce lo que prohíbe (no es un guard que no guarda)", () => {
    const desde = "features/dashboard/tablero/bloques/Barras.tsx";
    const fuente = [
      'import { PulsoTable } from "../../../../components/PulsoTable";',
      'import type { X } from "../../../../api/core";',
      'export { y } from "../../../../lib/formatoNumero";',
      'const z = await import("../estado/useTableroStore");',
      'import { create } from "zustand";',
      'import "../../../../lib/efecto";',
      'import { CATALOGO } from "../modelo/catalogo";',
      'import { motion } from "motion/react";',
      'import { nombreDeAtajo } from "../../../../lib/teclado";',
    ].join("\n");
    const motivos = especificadores(fuente).map((s) => motivoProhibido(desde, s) ?? "permitido");
    expect(motivos.sort()).toEqual(
      ["src/components", "src/api", "src/lib", "store", "store (zustand)", "src/lib", "permitido", "permitido", "permitido"].sort(),
    );
  });

  // Centinela: las carpetas de la superficie aún están vacías. Lo que no puede quedar mudo es el barrido:
  // su filtro encuentra los archivos de una carpeta que ya los tiene, y cada carpeta declarada cuelga de
  // un árbol que existe (si `tablero/` se mueve, esto se pone rojo en vez de vigilar nada).
  it("el escenario de los recorridos es superficie publicada: importar la app desde escenas/ se detecta", () => {
    expect(SUPERFICIE_PUBLICADA).toContain("features/dashboard/tablero/escenas/");
    expect(archivos(path.join(SRC, "features/dashboard/tablero/escenas")).length).toBeGreaterThan(3);
    const desde = "features/dashboard/tablero/escenas/Escenario.tsx";
    expect(motivoProhibido(desde, "../estado/useCargasEnVivo")).toBe("store");
    expect(motivoProhibido(desde, "../estado/useResultados")).toBe("store");
    expect(motivoProhibido(desde, "../../../../api/dashboardTablero")).toBe("src/api");
    expect(motivoProhibido(desde, "../modelo/escenas")).toBeNull();
  });

  it("el barrido encuentra archivos y las carpetas declaradas cuelgan de un árbol que existe", () => {
    expect(archivos(path.join(SRC, "features/dashboard/tablero/modelo")).length).toBeGreaterThan(3);
    for (const carpeta of SUPERFICIE_PUBLICADA) expect(existsSync(path.dirname(path.join(SRC, carpeta))), carpeta).toBe(true);
  });

  it("ningún archivo de la superficie importa src/api, src/lib, src/components ni un store", () => {
    const hallazgos = SUPERFICIE_PUBLICADA.flatMap((carpeta) =>
      archivos(path.join(SRC, carpeta)).flatMap((f) => {
        const desde = rel(f);
        return especificadores(readFileSync(f, "utf8")).flatMap((spec) => {
          const motivo = motivoProhibido(desde, spec);
          return motivo ? [`${desde}: ${spec} (${motivo})`] : [];
        });
      }),
    );
    expect(hallazgos, "La superficie publicada usa tablero/modelo y sus propios componentes.").toEqual([]);
  });
});
