import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Z12: los rótulos de Hojas de ruta van en castellano normal.
 *
 * El lienzo pintaba en mayúsculas "LO ELEGIDO", "MARGEN DE ERROR", "HOGARES POR NSE", el grupo de distrito de la
 * lista de rutas y los antetítulos del inspector, todo con `text-transform: uppercase` en el CSS del feature.
 * Gonzalo pidió rótulos sin versalitas (CLAUDE.md, Redacción). Este contrato falla si vuelve a aparecer una
 * transformación a mayúsculas o una variante de versalitas en el CSS o en un `style` del feature.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));

function archivos(dir: string, extension: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : archivos(completo, extension);
    return extension.test(e.name) && !/\.test\./.test(e.name) ? [completo] : [];
  });
}

const sinComentarios = (fuente: string) => fuente.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""));

const VETADO_CSS = /text-transform\s*:\s*(?:uppercase|capitalize)|font-variant-caps\s*:\s*(?!normal)|font-variant\s*:[^;]*\b(?:small-caps|all-small-caps|petite-caps|all-petite-caps|unicase|titling-caps)\b/i;
const VETADO_TSX = /textTransform\s*:\s*["'](?:uppercase|capitalize)["']|fontVariantCaps\s*:\s*["'](?!normal)/;

export function lineasConVersalitas(fuente: string, patron: RegExp): number[] {
  return sinComentarios(fuente)
    .split("\n")
    .flatMap((linea, i) => (patron.test(linea.replace(/^\s*\/\/.*$/, "")) ? [i + 1] : []));
}

const rel = (f: string) => path.relative(aqui, f).split(path.sep).join("/");

describe("rótulos sin versalitas en Hojas de ruta (Z12)", () => {
  const css = archivos(aqui, /\.css$/);
  const tsx = archivos(aqui, /\.tsx?$/);

  it("el barrido ve el CSS y los componentes del feature", () => {
    expect(css.length).toBeGreaterThan(15);
    expect(tsx.length).toBeGreaterThan(30);
  });

  it("el detector reconoce las formas vetadas y deja pasar las permitidas", () => {
    expect(lineasConVersalitas(".a { letter-spacing: 0.06em; text-transform: uppercase; }", VETADO_CSS)).toEqual([1]);
    expect(lineasConVersalitas(".a {\n  font-variant-caps: all-small-caps;\n}", VETADO_CSS)).toEqual([2]);
    expect(lineasConVersalitas(".a { font-variant: small-caps; }", VETADO_CSS)).toEqual([1]);
    expect(lineasConVersalitas(".a { font-variant-numeric: tabular-nums; text-transform: none; }", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas("/* text-transform: uppercase */", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas('<b style={{ textTransform: "uppercase" }}>', VETADO_TSX)).toEqual([1]);
  });

  it("ningún CSS del feature transforma rótulos a mayúsculas ni a versalitas", () => {
    const hallazgos = css.flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_CSS).map((n) => `${rel(f)}:${n}`));
    expect(hallazgos, "Rótulos en castellano normal: sin text-transform: uppercase ni versalitas.").toEqual([]);
  });

  it("ningún componente del feature lo hace con un style en línea", () => {
    const hallazgos = tsx.flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_TSX).map((n) => `${rel(f)}:${n}`));
    expect(hallazgos).toEqual([]);
  });
});
