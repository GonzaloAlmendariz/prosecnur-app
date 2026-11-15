import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **El kit compartido escribe sus rótulos en castellano normal (M15, 2026-11-15).**
 *
 * Las piezas de `components/` las usan todos los módulos: un `text-transform:
 * uppercase` en el antetítulo de la cabecera de pestaña, en el rótulo de las
 * cifras o en el antetítulo del panel lateral pintaba en mayúsculas los rótulos
 * de cada vista, y los features tenían que neutralizarlo con parches locales.
 * La regla de redacción de la casa pide rótulos sin versalitas. Este centinela
 * falla si una hoja de estilos del kit, o un `style` en línea de sus
 * componentes, vuelve a forzar mayúsculas o versalitas.
 *
 * Un dato que ya viene en mayúsculas (un código, un nombre de archivo) no se
 * reescribe: eso no pasa por CSS y queda fuera de este contrato.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));

function archivos(dir: string, extension: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : archivos(completo, extension);
    return extension.test(e.name) && !/\.test\./.test(e.name) ? [completo] : [];
  });
}

const VETADO_CSS = /text-transform\s*:\s*(?:uppercase|capitalize)|font-variant-caps\s*:(?!\s*normal\b)|font-variant\s*:[^;]*\b(?:small-caps|all-small-caps|petite-caps|all-petite-caps|unicase|titling-caps)\b/i;
const VETADO_TSX = /textTransform\s*:\s*["'](?:uppercase|capitalize)["']|fontVariantCaps\s*:\s*["'](?!normal)/;

/** Números de línea con una declaración vetada, sin contar comentarios. */
export function lineasConVersalitas(fuente: string, patron: RegExp): number[] {
  const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""));
  return sinComentarios
    .split("\n")
    .flatMap((linea, i) => (patron.test(linea.replace(/^\s*\/\/.*$/, "")) ? [i + 1] : []));
}

const rel = (f: string) => path.relative(aqui, f).split(path.sep).join("/");

describe("el kit sin mayúsculas ni versalitas forzadas (M15)", () => {
  const css = archivos(aqui, /\.css$/);
  const tsx = archivos(aqui, /\.tsx$/);

  it("el barrido ve las hojas y los componentes del kit, también los de sus subcarpetas", () => {
    expect(css.length).toBeGreaterThan(30);
    expect(tsx.length).toBeGreaterThan(60);
    expect(css.map(rel)).toEqual(expect.arrayContaining([
      "kit-tab-heading.css",
      "cifras-en-tarjeta.css",
      "procesamiento/mesa-procesamiento.css",
      "entregables/entregables.css",
    ]));
  });

  it("el detector reconoce las formas vetadas y deja pasar las neutras", () => {
    expect(lineasConVersalitas(".a { letter-spacing: 0.06em; text-transform: uppercase; }", VETADO_CSS)).toEqual([1]);
    expect(lineasConVersalitas(".a {\n  font-variant-caps: all-small-caps;\n}", VETADO_CSS)).toEqual([2]);
    expect(lineasConVersalitas(".a { font-variant: small-caps; }", VETADO_CSS)).toEqual([1]);
    expect(lineasConVersalitas(".a { font-variant-numeric: tabular-nums; text-transform: none; font-variant-caps: normal; }", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas("/* text-transform: uppercase */", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas('<b style={{ textTransform: "uppercase" }}>', VETADO_TSX)).toEqual([1]);
    expect(lineasConVersalitas('<b style={{ textTransform: "none" }}>', VETADO_TSX)).toEqual([]);
  });

  it("ninguna hoja del kit transforma rótulos a mayúsculas ni a versalitas", () => {
    const hallazgos = css.flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_CSS).map((n) => `${rel(f)}:${n}`));
    expect(hallazgos, "Rótulos en castellano normal: sin text-transform: uppercase ni versalitas.").toEqual([]);
  });

  it("ningún componente del kit fuerza mayúsculas en un style en línea", () => {
    const hallazgos = tsx.flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_TSX).map((n) => `${rel(f)}:${n}`));
    expect(hallazgos, "Rótulos en castellano normal: sin textTransform uppercase en línea.").toEqual([]);
  });
});
