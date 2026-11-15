import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Cálculo de muestra escribe sus rótulos en castellano normal.**
 *
 * El kit dejó de forzar mayúsculas en f625a2918 (`components/sinVersalitas`),
 * pero las hojas propias del módulo seguían pintando en mayúsculas espaciadas
 * "Información de la facultad", el chip "Vigente", las cabeceras de la matriz y
 * del Panorama, los rótulos del boxplot o la insignia de cifra validada. Este
 * centinela falla si una hoja de `features/calcMuestra/**`, o un `style` en
 * línea de sus componentes, vuelve a forzar mayúsculas o versalitas.
 *
 * Una sigla o un código que ya viene en mayúsculas no pasa por CSS y queda
 * fuera de este contrato. No hay excepciones vigentes; una nueva se agrega a
 * `EXCEPCIONES` con la razón al lado.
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

/** "archivo:línea" admitidos, cada uno con su razón. Hoy, ninguno. */
const EXCEPCIONES: Record<string, string> = {};

function lineasConVersalitas(fuente: string, patron: RegExp): number[] {
  const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""));
  return sinComentarios
    .split("\n")
    .flatMap((linea, i) => (patron.test(linea.replace(/^\s*\/\/.*$/, "")) ? [i + 1] : []));
}

const rel = (f: string) => path.relative(aqui, f).split(path.sep).join("/");

describe("Cálculo de muestra sin mayúsculas ni versalitas forzadas", () => {
  const css = archivos(aqui, /\.css$/);
  const tsx = archivos(aqui, /\.tsx$/);

  it("el barrido ve las hojas y los componentes del módulo, también los de sus subcarpetas", () => {
    expect(css.length).toBeGreaterThan(30);
    expect(tsx.length).toBeGreaterThan(200);
    expect(css.map(rel)).toEqual(expect.arrayContaining([
      "calcMuestra.css",
      "universidad/criterios/criterios.css",
      "universidad/definicion/definicion.css",
      "universidad/marco/matrizCascadaCriterios.css",
    ]));
  });

  it("el detector reconoce las formas vetadas y deja pasar las neutras", () => {
    expect(lineasConVersalitas(".a { letter-spacing: 0.06em; text-transform: uppercase; }", VETADO_CSS)).toEqual([1]);
    expect(lineasConVersalitas(".a {\n  font-variant-caps: all-small-caps;\n}", VETADO_CSS)).toEqual([2]);
    expect(lineasConVersalitas(".a { text-transform: none; font-variant-caps: normal; }", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas("/* text-transform: uppercase */", VETADO_CSS)).toEqual([]);
    expect(lineasConVersalitas('<b style={{ textTransform: "uppercase" }}>', VETADO_TSX)).toEqual([1]);
  });

  it("ninguna hoja del módulo transforma rótulos a mayúsculas ni a versalitas", () => {
    const hallazgos = css
      .flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_CSS).map((n) => `${rel(f)}:${n}`))
      .filter((h) => !(h in EXCEPCIONES));
    expect(hallazgos, "Rótulos en castellano normal: sin text-transform: uppercase ni versalitas.").toEqual([]);
  });

  it("ningún componente del módulo fuerza mayúsculas en un style en línea", () => {
    const hallazgos = tsx
      .flatMap((f) => lineasConVersalitas(readFileSync(f, "utf8"), VETADO_TSX).map((n) => `${rel(f)}:${n}`))
      .filter((h) => !(h in EXCEPCIONES));
    expect(hallazgos, "Rótulos en castellano normal: sin textTransform uppercase en línea.").toEqual([]);
  });
});
