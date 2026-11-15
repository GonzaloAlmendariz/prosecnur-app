import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Rótulos de Monitoreo territorial en castellano normal (M12, 2026-11-15).**
 *
 * La línea base de QA encontró eyebrows, cabeceras de tabla ("HOMBRE",
 * "18 A 29") y la miga de la pestaña en mayúsculas forzadas por CSS. La regla de
 * redacción de la casa pide rótulos en castellano normal, sin versalitas. Este
 * centinela falla si una hoja de estilos del perfil territorial, o la cabecera
 * del modo que comparte con los otros perfiles, vuelve a transformar el texto a
 * mayúsculas o a versalitas.
 *
 * Un nombre que el dato trae en mayúsculas (un formulario) no se reescribe: eso
 * no pasa por CSS y queda fuera de este contrato.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));
const monitoreo = path.resolve(aqui, "../..");

function hojas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return hojas(completo);
    return e.name.endsWith(".css") ? [completo] : [];
  });
}

const VETADO = /text-transform\s*:\s*uppercase|font-variant-caps\s*:\s*(?:all-)?(?:small|petite)-caps|font-variant\s*:[^;]*small-caps/i;

/** Declaraciones vetadas de una hoja, sin contar comentarios. */
export function versalitasEn(css: string): string[] {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""));
  return sinComentarios
    .split("\n")
    .map((linea, indice) => ({ linea: linea.trim(), numero: indice + 1 }))
    .filter(({ linea }) => VETADO.test(linea))
    .map(({ linea, numero }) => `${numero}: ${linea}`);
}

const HOJAS = [
  ...hojas(aqui),
  path.join(monitoreo, "shell/barraDelModo.css"),
];

describe("Monitoreo territorial sin mayúsculas ni versalitas forzadas", () => {
  it("el detector ve las tres formas vetadas y deja pasar las neutras", () => {
    expect(versalitasEn(".a { text-transform: uppercase; }")).toHaveLength(1);
    expect(versalitasEn(".a { font-variant-caps: all-small-caps; }")).toHaveLength(1);
    expect(versalitasEn(".a { font-variant: small-caps; }")).toHaveLength(1);
    expect(versalitasEn(".a { text-transform: none; font-variant-caps: normal; font-variant-numeric: tabular-nums; }")).toHaveLength(0);
    expect(versalitasEn("/* text-transform: uppercase */ .a {}")).toHaveLength(0);
  });

  it("recorre las hojas del perfil y la cabecera del modo", () => {
    expect(HOJAS.length).toBeGreaterThan(20);
  });

  it.each(HOJAS.map((hoja) => [path.relative(monitoreo, hoja).split(path.sep).join("/"), hoja]))(
    "%s no transforma rótulos a mayúsculas",
    (_rel, hoja) => {
      expect(versalitasEn(readFileSync(hoja, "utf8"))).toEqual([]);
    },
  );
});
