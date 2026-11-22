/**
 * Contrato de robustez de la hoja de los bloques (matriz de robustez, `arnes/`): la celda mide lo que el analista
 * declaró y el contenido se acomoda dentro. happy-dom no calcula geometría, así que aquí se fijan las reglas que el
 * arnés mide en el navegador.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TIPOS_CON_DIBUJO } from "./CuerpoDelBloque";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("bloques.css");
const lienzo = leer("../tablero.css");
const laminas = leer("../vista/laminas.css");

/** Cuerpo de la primera regla cuyo selector es exactamente `selector` en `css`. */
function regla(selector: string, css = hoja): string {
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  const m = re.exec(css);
  if (!m) throw new Error(`sin regla ${selector}`);
  return m[2];
}

describe("el alto declarado es un mínimo", () => {
  it("las filas de la página y del lienzo crecen con el contenido: el contenido habitual nunca se recorta", () => {
    expect(regla(".tb-rejilla")).toMatch(/grid-auto-rows:\s*minmax\(var\(--tb-fila\),\s*auto\)/);
    expect(regla(".tablero-lienzo-rejilla", lienzo)).toMatch(/grid-auto-rows:\s*minmax\(var\(--tb-fila\),\s*auto\)/);
    // Ninguna celda fija su alto con un contenedor de medida: eso impediría crecer.
    expect(hoja).not.toMatch(/container:\s*tbcelda|@container tbcelda/);
    expect(lienzo).not.toMatch(/tbcelda/);
  });

  it("el cuerpo solo se desplaza pasado un tope duro, con el título y el pie fijos", () => {
    const cuerpo = regla(".tb-bloque-cuerpo");
    expect(cuerpo).toMatch(/overflow-y:\s*auto/);
    expect(cuerpo).toMatch(/max-height:\s*var\(--tb-tope-cuerpo, none\)/);
    // El tope es el mayor entre el alto declarado y 14 filas de la rejilla, y solo existe en la página que se lee:
    // en el lienzo el contenido es inerte y no podría recorrerse.
    expect(hoja).toMatch(/\n\.tb-celda \.tb-bloque \{ --tb-tope-cuerpo: calc\(max\(660px, var\(--tb-alto-px, 0px\)\) - 96px\); \}/);
    expect(hoja).not.toMatch(/tablero-celda-contenido[^{]*\{[^}]*--tb-tope-cuerpo/);
    expect(hoja).toMatch(/\.tb-bloque-cab \{ flex: none;/);
    expect(hoja).toMatch(/\.tb-bloque-pie \{ flex: none;/);
  });

  it("cuando el cuerpo se desplaza se nota: barra a la vista y borde inferior desvanecido hasta llegar al final", () => {
    expect(regla('.tb-bloque-cuerpo[data-desplaza="si"]::-webkit-scrollbar')).toMatch(/width:\s*8px/);
    expect(regla('.tb-bloque-cuerpo[data-desplaza="si"]:not([data-fin="si"])')).toMatch(/mask-image:\s*linear-gradient\(to bottom, black calc\(100% - 36px\), transparent\)/);
  });

  it("una lámina no se desplaza: recorta y dice cuántas filas quedaron fuera", () => {
    expect(regla(".tb-lam .tb-lam-bloque .tb-bloque-cuerpo", laminas)).toMatch(/overflow:\s*hidden/);
    expect(regla(".tb-lam .tb-lam-bloque .tb-bloque-cuerpo[data-quedan]::after", laminas)).toMatch(/content:\s*"y " attr\(data-quedan\) " más"/);
    expect(regla('.tb-lam .tb-lam-bloque [data-fuera="si"]', laminas)).toMatch(/visibility:\s*hidden/);
  });
});

describe("el contenido se acomoda en su marco", () => {
  it("el contenido va centrado en el cuerpo con separadores que ceden primero; tabla y texto se leen desde arriba", () => {
    expect(hoja).toMatch(/\.tb-bloque-cuerpo::before,\s*\.tb-bloque-cuerpo::after\s*\{\s*content:\s*"";\s*flex:\s*1 1 0;\s*min-height:\s*0;\s*\}/);
    expect(hoja).toMatch(/\[data-tipo="tabla"\], \[data-tipo="texto"\]\) > \.tb-bloque-cuerpo::before,[\s\S]*?\{\s*content:\s*none;\s*\}/);
  });

  it.each([".tb-barra-rot", ".tb-escala-rot", ".tb-dona-ley-rot", ".tb-agrupada-rot", ".tb-cruce-nombre", ".tb-calor-rot", ".tb-radar-valores > li > span"])(
    "un rótulo largo ocupa dos líneas con corte por palabra: %s",
    (selector) => {
      const r = regla(selector);
      expect(r).toMatch(/-webkit-line-clamp:\s*2/);
      expect(r).toMatch(/overflow:\s*hidden/);
      expect(r).not.toMatch(/word-break:\s*break-all|hyphens:\s*auto/);
    },
  );

  it("la dona y el radar son cuadrados que caben en el ancho y en el alto que les toca", () => {
    const dona = regla(".tb-dona-marco");
    expect(dona).toMatch(/container:\s*tbdona\s*\/\s*size/);
    // El lado sale del alto declarado, entre 120 y 320 px: un bloque ancho no dibuja una dona que lo haga crecer.
    expect(dona).toMatch(/max-width:\s*clamp\(120px, calc\(var\(--tb-alto-px, 276px\) - 120px\), 320px\)/);
    expect(regla(".tb-dona-dibujo")).toMatch(/width:\s*min\(100cqw,\s*100cqh\)/);
    expect(regla(".tb-radar-marco")).toMatch(/container-type:\s*size/);
    expect(regla(".tb-radar-dibujo")).toMatch(/width:\s*min\(100cqw - [^,]+,\s*100cqh - [^)]+\)/);
    // La leyenda y la lista de valores van enteras: no tienen desplazamiento propio que parta una fila.
    expect(regla(".tb-dona-ley")).not.toMatch(/overflow/);
    expect(regla(".tb-radar-valores")).not.toMatch(/overflow/);
  });

  it("líneas y dispersión toman el alto que el cuerpo les deja, entre un mínimo y un tope", () => {
    const plot = regla(".tb-lineas-plot, .tb-dispersion-plot");
    expect(plot).toMatch(/flex:\s*1 1 200px/);
    expect(plot).toMatch(/min-height:\s*110px/);
    expect(plot).toMatch(/max-height:\s*440px/);
    expect(plot).not.toMatch(/[^-]height:\s*200px/);
  });

  it("el mapa mide lo que deja el alto declarado, con un mínimo, y su lista numerada va entera", () => {
    // Alto explícito: el marco es un contenedor de medida y no aportaría alto propio a la fila.
    expect(regla(".tb-mapa-marco")).toMatch(/height:\s*max\(130px, min\(calc\(var\(--tb-alto-px, 468px\) - 150px\), 75cqw\)\)/);
    expect(regla(".tb-mapa-marco")).toMatch(/flex:\s*none/);
    expect(regla(".tb-mapa-numeros")).not.toMatch(/overflow/);
    expect(regla(".tb-mapa")).toMatch(/justify-content:\s*safe center/);
  });

  it("la tabla se desplaza a lo ancho en su caja y a lo alto va entera: no parte una fila por su cuenta", () => {
    const marco = regla(".tb-tabla-marco");
    expect(marco).toMatch(/overflow-x:\s*auto/);
    expect(marco).toMatch(/overflow-y:\s*hidden/);
    expect(marco).toMatch(/flex:\s*none/);
  });

  it("cada tipo con dibujo dice que no cabe en una celda demasiado angosta, en lugar de dibujarse ilegible", () => {
    const m = /@container tbcuerpo \(max-width: 117px\) \{([\s\S]*?)\n\}/.exec(hoja);
    expect(m).not.toBeNull();
    for (const tipo of TIPOS_CON_DIBUJO) expect(m![1]).toContain(`[data-tipo="${tipo}"]`);
    expect(m![1]).toMatch(/> \.tb-bloque-chico \{ display: flex; \}/);
    expect(regla(".tb-bloque-cuerpo > .tb-bloque-chico")).toMatch(/display:\s*none/);
  });
});
