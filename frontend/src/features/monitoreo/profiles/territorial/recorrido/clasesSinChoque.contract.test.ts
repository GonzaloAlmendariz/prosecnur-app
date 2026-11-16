import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Una clase, un papel (QA del 2026-11-16 sobre Recorrido por GPS).**
 *
 * `.mon-rgps-barra` era a la vez la barra de herramientas del mapa y la barra
 * de avance por distrito del lateral. La segunda regla (alto de 8 px,
 * `overflow: hidden`) se aplicaba a la primera: la barra de arriba medía 17 px
 * y se comía los segmentados de capa y "Tabla de UMP".
 *
 * `clasesRaizUnicas.contract.test.ts` no lo vio por dos razones: no recorre
 * `recorrido/` ni `lienzo/`, y cuenta una clase por hoja (un `Set`), así que
 * dos declaraciones de la misma clase en LA MISMA hoja pasaban. Este contrato
 * mira las dos cosas en las hojas de esta vista: que una clase suelta no se
 * declare en dos hojas, y que dentro de una hoja no se declare dos veces la
 * misma propiedad con valores distintos fuera de un `@media`.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));
const CARPETAS = [aqui, path.resolve(aqui, "../lienzo")];

function hojas(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) return hojas(ruta);
    return nombre.endsWith(".css") ? [ruta] : [];
  });
}

/** Quita comentarios y bloques `@media`/`@keyframes`/`@supports` (con su anidado). */
function nivelSuperior(css: string): string {
  let texto = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let salida = "";
  let i = 0;
  while (i < texto.length) {
    if (texto[i] === "@") {
      const abre = texto.indexOf("{", i);
      if (abre < 0) break;
      let nivel = 1;
      let j = abre + 1;
      while (j < texto.length && nivel > 0) {
        if (texto[j] === "{") nivel += 1;
        else if (texto[j] === "}") nivel -= 1;
        j += 1;
      }
      i = j;
      continue;
    }
    salida += texto[i];
    i += 1;
  }
  texto = salida;
  return texto;
}

/** Por clase suelta (`.x` como selector entero), las propiedades declaradas y sus valores. */
export function declaracionesSueltas(css: string): Map<string, Map<string, Set<string>>> {
  const salida = new Map<string, Map<string, Set<string>>>();
  for (const regla of nivelSuperior(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectores = regla[1].split(",").map((s) => s.trim());
    const propiedades = [...regla[2].matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)].map((p) => [p[1].trim(), p[2].trim()] as const);
    for (const selector of selectores) {
      const clase = selector.match(/^\.([a-z][a-z0-9-]*)$/)?.[1];
      if (!clase) continue;
      const porPropiedad = salida.get(clase) ?? new Map<string, Set<string>>();
      for (const [propiedad, valor] of propiedades) porPropiedad.set(propiedad, (porPropiedad.get(propiedad) ?? new Set()).add(valor));
      salida.set(clase, porPropiedad);
    }
  }
  return salida;
}

/** Clases que declaran una misma propiedad con dos valores en el nivel superior de una hoja. */
export function choques(css: string): string[] {
  return [...declaracionesSueltas(css)].flatMap(([clase, propiedades]) =>
    [...propiedades].filter(([, valores]) => valores.size > 1).map(([propiedad]) => `.${clase} { ${propiedad} }`));
}

const HOJAS = CARPETAS.flatMap(hojas).map((ruta) => ({ nombre: path.relative(aqui, ruta), css: readFileSync(ruta, "utf8") }));

describe("las clases de Recorrido por GPS tienen un solo papel", () => {
  it("el detector ve el choque que tuvo la barra", () => {
    const css = ".x-barra,\n.x-pie {\n  gap: 8px;\n}\n.x-barra {\n  display: flex;\n  gap: 2px;\n  height: 8px;\n}";
    expect(choques(css)).toEqual([".x-barra { gap }"]);
  });

  it("partir una clase en dos reglas sin contradecirse, o cambiarla en un @media, no es choque", () => {
    expect(choques(".a,\n.b {\n  gap: 8px;\n}\n.a {\n  border-bottom: 1px solid red;\n}\n@media (max-width: 900px) {\n  .a { gap: 4px; }\n}")).toEqual([]);
  });

  it("recorre las hojas de la vista", () => {
    expect(HOJAS.length).toBeGreaterThanOrEqual(2);
  });

  it("ninguna hoja declara la misma propiedad de una clase suelta con dos valores", () => {
    expect(HOJAS.flatMap((hoja) => choques(hoja.css).map((choque) => `${hoja.nombre}: ${choque}`))).toEqual([]);
  });

  it("ninguna clase suelta se declara en dos hojas", () => {
    const donde = new Map<string, string[]>();
    for (const hoja of HOJAS) {
      for (const clase of declaracionesSueltas(hoja.css).keys()) donde.set(clase, [...(donde.get(clase) ?? []), hoja.nombre]);
    }
    expect(Object.fromEntries([...donde].filter(([, nombres]) => nombres.length > 1))).toEqual({});
  });
});
