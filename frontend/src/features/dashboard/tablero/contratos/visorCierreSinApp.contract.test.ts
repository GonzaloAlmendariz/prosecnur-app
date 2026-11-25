import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SUPERFICIE_PUBLICADA } from "../superficiePublicada";

/**
 * **Todo lo que el visor alcanza es publicable** (revisión de contratos, K6; ADR 0151 §11).
 *
 * `visorSinApp.contract.test.ts` mira lo que importan los archivos de `visor-tablero/` y
 * `superficiePublicadaSinApp.contract.test.ts` lo que importan las carpetas de la superficie. Ninguno sigue la cadena:
 * un archivo de `modelo/`, de `envoltura/` o de una carpeta recién declarada puede traer la app al compilado sin que
 * nadie lo vea. Aquí se recorre el grafo completo desde `visor-tablero/main.tsx` (con los `import type` también: el
 * visor no compila contra la app) y se exige, de cada archivo alcanzado:
 *
 * - que viva en el visor, en la superficie publicada, en `modelo/`, en `envoltura/`, en las hojas de tokens o en `vendor/`;
 * - que no importe `src/api`, `src/lib`, `src/components`, un store, `tablero/estado/` ni `zustand`;
 * - que no use una librería fuera de la lista cerrada (nada que calcule cifras: el visor dibuja lo que el paquete trae
 *   calculado, ADR 0151 y `docs/arquitectura-prosecnur.md`);
 * - que no hable con un servidor: solo `visor-tablero/origenPaquete.ts` puede llamar a `fetch`.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "../../../..");

const PREFIJOS_PERMITIDOS = [
  "visor-tablero/",
  ...SUPERFICIE_PUBLICADA,
  "features/dashboard/tablero/modelo/",
  "features/dashboard/tablero/envoltura/",
  "vendor/",
];
const HOJAS_PERMITIDAS = ["app/tokens.css", "app/tokens-datos.css", "app/movimiento.css", "app/tipografia.css"];
/** Lista cerrada de paquetes externos. Una estadística, un cliente HTTP o un store no entran sin decidirlo aquí. */
const EXTERNOS_PERMITIDOS = ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "html-to-image", "lucide-react"];
const PROHIBIDAS = ["api/", "lib/", "components/", "features/dashboard/tablero/estado/"] as const;
/**
 * Deuda declarada (K15): `bloques/Cifra.tsx` aún importa `lector/nombreDeLaBase.ts`, un reexport de
 * `lector/publicado/nombreDeLaBase.ts`. Es el único archivo fuera de lo publicable que se tolera; el último test lo
 * obliga a borrarse cuando `Cifra.tsx` apunte a la ruta nueva.
 */
const REEXPORT_PENDIENTE = "features/dashboard/tablero/lector/nombreDeLaBase.ts";
const UNICO_CON_FETCH = "visor-tablero/origenPaquete.ts";

const sinComentarios = (fuente: string) => fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

export interface Importacion {
  spec: string;
}

/** Todos los especificadores de la fuente, de valor o de tipo: import, export-from, import dinámico e import de efecto. */
export function importaciones(fuente: string): Importacion[] {
  const sin = sinComentarios(fuente);
  const patrones = [
    /\b(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  return patrones.flatMap((re) => [...sin.matchAll(re)].map((m) => ({ spec: m[1] })));
}

/** Motivo por el que un archivo alcanzado no puede viajar en el visor, o `null`. */
export function motivoDeArchivo(rutaRelativa: string): string | null {
  if (HOJAS_PERMITIDAS.includes(rutaRelativa)) return null;
  if (PROHIBIDAS.some((p) => rutaRelativa.startsWith(p)) || /(?:^|\/)(?:\w*Store|store)\.tsx?$/.test(rutaRelativa)) {
    return "es de la app";
  }
  if (!PREFIJOS_PERMITIDOS.some((p) => rutaRelativa.startsWith(p))) return "fuera de lo publicable";
  return null;
}

/** Motivo por el que un paquete externo no puede importarse, o `null`. */
export function motivoDeExterno(spec: string): string | null {
  if (spec === "zustand" || spec.startsWith("zustand/")) return "store (zustand)";
  const base = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
  return EXTERNOS_PERMITIDOS.includes(spec) || EXTERNOS_PERMITIDOS.includes(base) ? null : "paquete fuera de la lista cerrada";
}

/** Llamadas de red que solo el origen del paquete puede escribir. */
export function usaRed(fuente: string): boolean {
  return /\b(?:fetch|sendBeacon)\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b/.test(sinComentarios(fuente));
}

type Lector = (ruta: string) => string | null;

/** Lee un archivo relativo a src; `null` si no existe. Las hojas y otros recursos existen con contenido vacío. */
const leerDelDisco: Lector = (ruta) => {
  const f = path.join(SRC, ruta);
  return existsSync(f) && statSync(f).isFile() ? (/\.tsx?$/.test(ruta) ? readFileSync(f, "utf8") : "") : null;
};

function resolver(desde: string, spec: string, leer: Lector): string | null {
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(desde), spec));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    if (leer(c) !== null) return c;
  }
  return null;
}

interface Recorrido {
  alcanzados: string[];
  hallazgos: string[];
}

function recorrerDesde(entrada: string, leer: Lector = leerDelDisco): Recorrido {
  const vistos = new Set<string>();
  const hallazgos: string[] = [];
  const cola = [entrada];
  while (cola.length) {
    const f = cola.pop() as string;
    if (vistos.has(f)) continue;
    vistos.add(f);
    const motivo = f === REEXPORT_PENDIENTE ? null : motivoDeArchivo(f);
    if (motivo) hallazgos.push(`${f}: ${motivo}`);
    if (!/\.tsx?$/.test(f)) continue;
    const fuente = leer(f) ?? "";
    if (f !== UNICO_CON_FETCH && usaRed(fuente)) hallazgos.push(`${f}: habla con un servidor`);
    for (const { spec } of importaciones(fuente)) {
      if (!spec.startsWith(".")) {
        const m = motivoDeExterno(spec);
        if (m) hallazgos.push(`${f}: ${spec} (${m})`);
        continue;
      }
      const destino = resolver(f, spec, leer);
      if (destino === null) {
        // Un recurso sin archivo propio (por ejemplo una hoja) que no se resuelve es un enlace roto: se avisa.
        hallazgos.push(`${f}: ${spec} (no se resuelve)`);
        continue;
      }
      cola.push(destino);
    }
  }
  return { alcanzados: [...vistos].sort(), hallazgos };
}

describe("el visor alcanza solo lo publicable", () => {
  it("los detectores reconocen lo que prohíben (no es un guard que no guarda)", () => {
    expect(motivoDeArchivo("api/core.ts")).toBe("es de la app");
    expect(motivoDeArchivo("lib/formatoNumero.ts")).toBe("es de la app");
    expect(motivoDeArchivo("components/Panel.tsx")).toBe("es de la app");
    expect(motivoDeArchivo("features/dashboard/tablero/estado/useCargasEnVivo.ts")).toBe("es de la app");
    expect(motivoDeArchivo("features/dashboard/tablero/bloques/tableroStore.ts")).toBe("es de la app");
    expect(motivoDeArchivo("features/dashboard/tablero/editor/EditorDiseno.tsx")).toBe("fuera de lo publicable");
    expect(motivoDeArchivo("features/dashboard/tablero/lector/VistaPrevia.tsx")).toBe("fuera de lo publicable");
    expect(motivoDeArchivo("features/dashboard/tablero/lector/nombreDeLaBase.ts")).toBe("fuera de lo publicable");
    expect(motivoDeArchivo("app/theme.css")).toBe("fuera de lo publicable");
    expect(motivoDeArchivo("app/tokens.css")).toBeNull();
    expect(motivoDeArchivo("features/dashboard/tablero/lector/publicado/Resaltado.ts")).toBeNull();
    expect(motivoDeArchivo("features/dashboard/tablero/envoltura/CabeceraDelTablero.tsx")).toBeNull();
    expect(motivoDeExterno("zustand")).toBe("store (zustand)");
    expect(motivoDeExterno("simple-statistics")).toBe("paquete fuera de la lista cerrada");
    expect(motivoDeExterno("react-router-dom")).toBe("paquete fuera de la lista cerrada");
    expect(motivoDeExterno("react-dom/client")).toBeNull();
    expect(motivoDeExterno("lucide-react/dist/esm/icons/x.mjs")).toBeNull();
    expect(usaRed("const r = await fetch(url);")).toBe(true);
    expect(usaRed("// fetch(url)\nconst a = 1;")).toBe(false);
    expect(importaciones('import type { A } from "../api/core";\nimport "./x.css";\nexport * from "./y";').map((i) => i.spec)).toEqual(["../api/core", "./y", "./x.css"]);
  });

  it("un recorrido que cruza un archivo de la app, un paquete fuera de la lista o una llamada de red se detecta", () => {
    const fuentes: Record<string, string> = {
      "visor-tablero/main.tsx": 'import { a } from "../features/dashboard/tablero/modelo/a";\nimport s from "simple-statistics";',
      "features/dashboard/tablero/modelo/a.ts": 'import type { B } from "../estado/b";\nexport const a = () => fetch("/x");',
      "features/dashboard/tablero/estado/b.ts": "export type B = number;",
    };
    const { hallazgos } = recorrerDesde("visor-tablero/main.tsx", (ruta) => fuentes[ruta] ?? null);
    expect(hallazgos.sort()).toEqual(
      [
        "features/dashboard/tablero/estado/b.ts: es de la app",
        "features/dashboard/tablero/modelo/a.ts: habla con un servidor",
        "visor-tablero/main.tsx: simple-statistics (paquete fuera de la lista cerrada)",
      ].sort(),
    );
  });

  it("el recorrido se sigue de verdad (centinela): llega a la sala, al modelo y a la envoltura", () => {
    const { alcanzados } = recorrerDesde("visor-tablero/main.tsx");
    expect(alcanzados.length).toBeGreaterThan(200);
    expect(alcanzados).toEqual(
      expect.arrayContaining([
        "visor-tablero/VisorApp.tsx",
        "features/dashboard/tablero/vista/SalaEnVivo.tsx",
        "features/dashboard/tablero/modelo/tipos.ts",
        "features/dashboard/tablero/envoltura/CabeceraDelTablero.tsx",
        "app/tokens.css",
      ]),
    );
  });

  it("nada de lo que el visor alcanza es de la app, de un paquete fuera de la lista ni habla con un servidor", () => {
    const { hallazgos } = recorrerDesde("visor-tablero/main.tsx");
    expect(hallazgos, "El visor dibuja cifras publicadas: no importa la app, no calcula y solo origenPaquete usa fetch.").toEqual([]);
  });

  it("el reexport pendiente sigue haciendo falta: si nadie lo alcanza ya, se borra con su excepción", () => {
    const { alcanzados } = recorrerDesde("visor-tablero/main.tsx");
    expect(alcanzados, "Nadie importa ya lector/nombreDeLaBase.ts: bórralo y quita REEXPORT_PENDIENTE.").toContain(REEXPORT_PENDIENTE);
  });
});
