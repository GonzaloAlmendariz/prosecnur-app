import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **El visor no importa la app** (ADR 0151 §11 y Cumplimiento).
 *
 * El visor es un programa aparte: se compila con `vite.visor.config.ts` a
 * `api/inst/visor` y viaja en cada paquete. Ningún archivo de
 * `src/visor-tablero/` importa `src/api`, `src/lib`, `src/components` ni un
 * store; de `features/` solo puede usar la superficie publicada del tablero
 * (`modelo/`, `bloques/`, `vista/`, `lector/publicado/`, `escenas/` y `envoltura/`), y de `app/` solo las cuatro hojas de
 * tokens, nunca `theme.css` (612 kB, fuera del tope de 400 kB).
 *
 * Cuenta también los `import type` y los de hojas de estilo.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "..");
const FRONTEND = path.resolve(SRC, "..");

// Las piezas publicadas del lector (resaltado, vistas, detalle, imagen y pantalla completa) son superficie
// publicada desde E5 (`tablero/superficiePublicada.ts`): el visor las monta igual que la app.
const FEATURES_PERMITIDAS = [
  "features/dashboard/tablero/modelo/",
  "features/dashboard/tablero/bloques/",
  "features/dashboard/tablero/vista/",
  "features/dashboard/tablero/lector/publicado/",
  "features/dashboard/tablero/escenas/",
  // La envoltura que el lector ve en la app y en el publicado (cabecera, pestañas, entrada a recorridos).
  "features/dashboard/tablero/envoltura/",
];
const HOJAS_PERMITIDAS = ["app/tokens.css", "app/tokens-datos.css", "app/tokens-tablero-formatos.css", "app/movimiento.css", "app/tipografia.css"];

/** Especificadores de import, export-from, import dinámico e import de efecto (el mismo detector que `superficiePublicadaSinApp`). */
export function especificadores(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const patrones = [
    /\b(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  return patrones.flatMap((re) => [...sin.matchAll(re)].map((m) => m[1]));
}

const PROHIBIDAS = ["api/", "lib/", "components/"] as const;
/**
 * Única pieza de lib/ que viaja: `lib/teclado.ts` no importa nada y es donde vive el «⌘» de cada sistema
 * (contrato `lib/teclado.contract.test.ts`). El lector la usa para rotular sus atajos igual que la app.
 */
const LIB_PUBLICABLE = ["lib/teclado"];

function motivoProhibido(desde: string, spec: string): string | null {
  if (spec === "zustand" || spec.startsWith("zustand/")) return "store (zustand)";
  if (!spec.startsWith(".")) return null;
  const destino = path.posix.normalize(path.posix.join(path.posix.dirname(desde), spec));
  if (LIB_PUBLICABLE.includes(destino.replace(/\.tsx?$/, ""))) return null;
  const carpeta = PROHIBIDAS.find((p) => destino.startsWith(p));
  if (carpeta) return `src/${carpeta.slice(0, -1)}`;
  if (destino.startsWith("features/dashboard/tablero/estado/") || /(?:^|\/)(?:\w*Store|store)(?:\.tsx?)?$/.test(destino)) return "store";
  return null;
}

/** Motivo por el que el visor no puede importar `spec` desde `desde` (rutas relativas a src), o `null`. */
export function motivoDelVisor(desde: string, spec: string): string | null {
  const comun = motivoProhibido(desde, spec);
  if (comun) return comun;
  if (!spec.startsWith(".")) return null;
  const destino = path.posix.normalize(path.posix.join(path.posix.dirname(desde), spec));
  if (destino.startsWith("visor-tablero/")) return null;
  if (LIB_PUBLICABLE.includes(destino.replace(/\.tsx?$/, ""))) return null;
  if (destino.startsWith("features/")) return FEATURES_PERMITIDAS.some((p) => destino.startsWith(p)) ? null : "features fuera de la superficie publicada";
  if (destino.startsWith("app/")) return HOJAS_PERMITIDAS.includes(destino) ? null : "app/ fuera de las hojas de tokens";
  if (destino.startsWith("vendor/")) return null;
  return "fuera de la superficie publicada";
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

describe("visor sin la app", () => {
  it("el detector reconoce lo que prohíbe (no es un guard que no guarda)", () => {
    const desde = "visor-tablero/VisorApp.tsx";
    const casos: [string, string | null][] = [
      ["../api/core", "src/api"],
      ["../lib/formatoNumero", "src/lib"],
      ["../lib/teclado", null],
      ["../components/Panel", "src/components"],
      ["../features/dashboard/tablero/estado/useTableroStore", "store"],
      ["../features/dashboard/tablero/editor/EditorDiseno", "features fuera de la superficie publicada"],
      ["../features/dashboard/DashboardPage", "features fuera de la superficie publicada"],
      ["../app/theme.css", "app/ fuera de las hojas de tokens"],
      ["zustand", "store (zustand)"],
      ["../features/dashboard/tablero/vista/PaginaRender", null],
      ["../features/dashboard/tablero/lector/publicado/VistasGuardadas", null],
      // Lo del lector que solo vive en la app (lee un store o usa el kit) sigue fuera.
      ["../features/dashboard/tablero/lector/VistaPrevia", "features fuera de la superficie publicada"],
      ["../features/dashboard/tablero/modelo/tipos", null],
      ["../features/dashboard/tablero/escenas/Escenario", null],
      ["../features/dashboard/tablero/envoltura/CabeceraDelTablero", null],
      // Lo del escenario que pide cifras al motor vive en estado/: el visor no lo alcanza.
      ["../features/dashboard/tablero/estado/useCargasEnVivo", "store"],
      ["../app/tokens.css", null],
      ["./origenPaquete", null],
      ["react", null],
    ];
    for (const [spec, motivo] of casos) expect(motivoDelVisor(desde, spec), spec).toBe(motivo);
  });

  it("el barrido encuentra los archivos del visor (centinela)", () => {
    const vistos = archivos(AQUI).map(rel);
    expect(vistos.length).toBeGreaterThan(2);
    expect(vistos).toEqual(expect.arrayContaining(["visor-tablero/VisorApp.tsx", "visor-tablero/main.tsx", "visor-tablero/origenPaquete.ts"]));
  });

  it("ningún archivo del visor importa la app", () => {
    const hallazgos = archivos(AQUI).flatMap((f) => {
      const desde = rel(f);
      return especificadores(readFileSync(f, "utf8")).flatMap((spec) => {
        const motivo = motivoDelVisor(desde, spec);
        return motivo ? [`${desde}: ${spec} (${motivo})`] : [];
      });
    });
    expect(hallazgos, "El visor usa tablero/modelo, tablero/bloques, tablero/vista y las hojas de tokens.").toEqual([]);
  });

  it("la compilación es aparte: raíz propia, salida a api/inst/visor, rutas relativas y un solo trozo", () => {
    const config = readFileSync(path.join(FRONTEND, "vite.visor.config.ts"), "utf8");
    expect(config).toMatch(/root:\s*path\.resolve\(aqui,\s*"src\/visor-tablero"\)/);
    expect(config).toMatch(/outDir:\s*path\.resolve\(aqui,\s*"\.\.\/api\/inst\/visor"\)/);
    expect(config).toMatch(/base:\s*"\.\/"/);
    expect(config).toMatch(/inlineDynamicImports:\s*true/);
    expect(config).toMatch(/cssCodeSplit:\s*false/);
    const paquete = JSON.parse(readFileSync(path.join(FRONTEND, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(paquete.scripts["build:visor"]).toMatch(/vite build --config vite\.visor\.config\.ts/);
  });
});
