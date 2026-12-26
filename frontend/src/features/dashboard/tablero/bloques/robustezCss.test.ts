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
const lienzo = leer("../editor/lienzo.css");
const laminas = leer("../vista/laminas.css");

/** Cuerpo de la primera regla cuyo selector es exactamente `selector` en `css`. */
function regla(selector: string, css = hoja): string {
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  const m = re.exec(css);
  if (!m) throw new Error(`sin regla ${selector}`);
  return m[2];
}

describe("el alto declarado es el que se ve", () => {
  it("las filas de la página que se lee miden lo declarado, como las del lienzo (enmienda del 2026-11-26 al ADR 0151)", () => {
    // Un Distrito de 6 por 7 en Diseño medía en Vista previa más de 1.100 px y estiraba a su vecino: el tamaño que el
    // analista fija se respeta en Vista previa, en el visor y al presentar, y ninguna fila crece por un bloque.
    expect(regla(".tb-rejilla")).toMatch(/grid-auto-rows:\s*var\(--tb-fila\);/);
    expect(regla(".tb-rejilla")).not.toMatch(/minmax\(var\(--tb-fila\),\s*auto\)/);
    expect(regla(".tablero-lienzo-rejilla", lienzo)).toMatch(/grid-auto-rows:\s*var\(--tb-fila\);/);
    // Lo que no cabe se resuelve como en Diseño: filas enteras fuera y "y N más" (`BarrasEnLaCelda.ts`), salvo en
    // pantalla completa, que muestra todo.
    expect(regla('.tb-celda:not(:fullscreen) :is(.tb-barras, .tb-div) > [data-fuera="si"]')).toMatch(/display:\s*none/);
    expect(regla(".tb-celda:not(:fullscreen) .tb-bloque-cuerpo[data-quedan]::after")).toMatch(/content:\s*"y " attr\(data-quedan\) " más" attr\(data-cuales\)/);
    // El cuerpo de las barras no se desplaza: si se desplazara, la nota quedaría debajo, fuera de la vista.
    expect(regla(".tb-celda:not(:fullscreen) .tb-bloque-cuerpo:has(> :is(.tb-barras, .tb-div))")).toMatch(/overflow:\s*visible;\s*min-height:\s*auto;\s*flex-shrink:\s*0/);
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
    expect(hoja).not.toMatch(/tablero-celda-contenido[^{]*\{[^}]*--tb-tope-cuerpo:/);
    expect(hoja).toMatch(/\.tb-bloque-cab \{ flex: none;/);
    expect(hoja).toMatch(/\.tb-bloque-pie \{ flex: none;/);
  });

  it("cuando el cuerpo o una lista se desplaza se nota: barra a la vista, con su carril, y borde inferior desvanecido hasta llegar al final", () => {
    const caja = ':is(.tb-bloque-cuerpo, [data-tb-lista])[data-desplaza="si"]';
    // `scrollbar-color` en `auto`: con un color heredado, Chromium descarta `::-webkit-scrollbar` y la barra flota.
    expect(regla(caja)).toMatch(/scrollbar-color:\s*auto/);
    expect(regla(`${caja}::-webkit-scrollbar`)).toMatch(/width:\s*10px/);
    expect(regla(`${caja}::-webkit-scrollbar-track`)).toMatch(/background:\s*var\(--tb-pista\)/);
    const mascara = regla(`${caja}:not([data-fin="si"])`);
    expect(mascara).toMatch(/mask-image:\s*linear-gradient\(to bottom, black calc\(100% - 36px\), transparent\)/);
    // La máscara deja opacos los 10 px de la barra: el desvanecido no la borra.
    expect(mascara).toMatch(/mask-size:\s*calc\(100% - 10px\) 100%, 10px 100%/);
  });

  it("junto a un dibujo se desplaza la lista, no el cuerpo: el dibujo queda entero", () => {
    expect(regla("[data-tb-lista]")).toMatch(/overflow-y:\s*auto/);
    // En el lienzo nada se desplaza: la lista va entera y el bloque crece.
    expect(regla(".tablero-celda-contenido [data-tb-lista]")).toMatch(/overflow:\s*visible/);
    // La dona, el radar y el mapa ceden alto dentro del tope del cuerpo en vez de rebasarlo.
    for (const s of [".tb-dona", ".tb-radar"]) expect(regla(s)).toMatch(/flex:\s*1 1 auto;\s*min-height:\s*0/);
    expect(regla(".tb-dona-ley")).toMatch(/max-height:\s*100%/);
    expect(regla(".tb-radar-valores")).toMatch(/max-height:\s*100%/);
  });

  it("una lámina no se desplaza: recorta y dice cuántas filas quedaron fuera", () => {
    expect(regla(".tb-lam .tb-lam-bloque .tb-bloque-cuerpo", laminas)).toMatch(/overflow:\s*hidden/);
    expect(regla(".tb-lam .tb-lam-bloque .tb-bloque-cuerpo[data-quedan]::after", laminas)).toMatch(/content:\s*"y " attr\(data-quedan\) " más"/);
    expect(regla('.tb-lam .tb-lam-bloque [data-fuera="si"]', laminas)).toMatch(/visibility:\s*hidden/);
  });
});

describe("el contenido se acomoda en su marco", () => {
  it("el contenido va centrado en el cuerpo con separadores que ceden primero; tabla, texto y ficha técnica se leen desde arriba", () => {
    expect(hoja).toMatch(/\.tb-bloque-cuerpo::before,\s*\.tb-bloque-cuerpo::after\s*\{\s*content:\s*"";\s*flex:\s*1 1 0;\s*min-height:\s*0;\s*\}/);
    expect(hoja).toMatch(/\[data-tipo="tabla"\], \[data-tipo="texto"\], \[data-tipo="ficha_tecnica"\]\) > \.tb-bloque-cuerpo::before,[\s\S]*?\{\s*content:\s*none;\s*\}/);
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

  it("la dona y el radar van centrados en su mitad, con el lado que deje el menor de sus dos lados y un tope", () => {
    const dona = regla(".tb-dona-marco");
    expect(dona).toMatch(/container:\s*tbdona\s*\/\s*size/);
    // El marco ocupa toda su mitad (ancho y alto de la fila) y el dibujo se centra dentro.
    expect(dona).toMatch(/align-self:\s*stretch;\s*justify-self:\s*stretch/);
    expect(dona).toMatch(/place-items:\s*center/);
    // Pide como mínimo el lado que cabe en el alto declarado, de 120 a 340 px, sin pasar del ancho del cuerpo.
    expect(dona).toMatch(/min-height:\s*min\(100cqw, clamp\(120px, calc\(var\(--tb-alto-min, 276px\) - 120px\), 340px\)\)/);
    expect(regla(".tb-dona-dibujo")).toMatch(/width:\s*min\(100cqw,\s*100cqh,\s*var\(--tb-dona-tope, 340px\)\)/);
    const radar = regla(".tb-radar-marco");
    expect(radar).toMatch(/container-type:\s*size/);
    expect(radar).toMatch(/align-self:\s*stretch;\s*justify-self:\s*stretch/);
    expect(regla(".tb-radar-dibujo")).toMatch(/width:\s*min\(100cqw - [^,]+,\s*100cqh - [^,]+,\s*400px\)/);
    // Ninguno de los dos marcos fija su proporción: eso los dejaba en una esquina de una celda ancha.
    expect(dona).not.toMatch(/aspect-ratio/);
    expect(radar).not.toMatch(/aspect-ratio/);
  });

  it("líneas y dispersión toman el alto que el cuerpo les deja, entre un mínimo y un tope", () => {
    const plot = regla(".tb-lineas-plot, .tb-dispersion-plot");
    expect(plot).toMatch(/flex:\s*1 1 200px/);
    expect(plot).toMatch(/min-height:\s*110px/);
    expect(plot).toMatch(/max-height:\s*440px/);
    expect(plot).not.toMatch(/[^-]height:\s*200px/);
  });

  it("el mapa es el protagonista: toma todo el alto que sobra, con un mínimo, y la lista al lado no estira el bloque", () => {
    const mapa = regla(".tb-mapa");
    // Toma el alto que le sobra al cuerpo antes que los separadores que centran.
    expect(mapa).toMatch(/flex:\s*100 1 auto/);
    // Con la lista debajo, el mínimo descuenta el alto que la lista pide (tercera pasada, 2026-11-25).
    expect(mapa).toMatch(/--tb-mapa-min:\s*max\(160px, min\(85cqw, calc\(var\(--tb-alto-min, 468px\) - 210px - var\(--tb-mapa-lista-alto, 0px\)\)\)\)/);
    // El marco no aporta alto propio más allá de su mínimo; el lienzo lo llena entero.
    expect(regla(".tb-mapa-marco")).toMatch(/min-height:\s*var\(--tb-mapa-min\)/);
    expect(regla(".tb-mapa-lienzo")).toMatch(/position:\s*absolute;\s*inset:\s*0/);
    // Al lado, el dibujo toma el ancho que el territorio ocupa y la lista el resto.
    expect(regla('.tb-mapa[data-lado="si"]')).toMatch(/grid-template-columns:\s*minmax\(0, var\(--tb-mapa-dibujo, 1fr\)\) minmax\(240px, 1fr\)/);
    // La lista al lado no aporta alto: toma el de la fila (contención de tamaño); debajo, va a su alto.
    expect(regla('.tb-mapa[data-lado="si"] > .tb-mapa-lado')).toMatch(/container-type:\s*size/);
    expect(regla(".tb-mapa-numeros")).not.toMatch(/max-height|overflow/);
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

describe("en la página nada se recorta con puntos suspensivos (R13, R20)", () => {
  it("rótulos de barras, escala, dona, tabla, calor, radar, lista del mapa, fila de cifras y el pie se parten en líneas", () => {
    const m = /\.tb-celda :is\(([^)]*(?:\)[^)]*)*?)\)\s*\{([^}]*)\}/.exec(hoja);
    expect(m, "regla de la página sin recorte").not.toBeNull();
    const [, selectores, cuerpo] = m!;
    for (const s of [".tb-bloque-base", ".tb-barra-rot", ".tb-escala-rot", ".tb-tabla-rot", ".tb-calor-rot", ".tb-mapa-numeros > li > span:first-of-type", ".tb-cifra-rot"]) {
      expect(selectores).toContain(s);
    }
    // La leyenda de la dona sale de esta regla (tanda 5, B4): con rótulos largos sacaba el bloque de su caja. Va en dos
    // líneas con el recorte que distingue a cada opción (`cortePorPalabra.ts`, `defectosTanda5.test.tsx`).
    expect(selectores).not.toContain(".tb-dona-ley-rot");
    expect(cuerpo).toMatch(/-webkit-line-clamp:\s*unset/);
    expect(cuerpo).toMatch(/overflow:\s*visible/);
    expect(regla(".tb-celda .tb-escala-ley > li")).toMatch(/white-space:\s*normal/);
  });
});

describe("el alto real no se realimenta (B4)", () => {
  it("lo que aporta alto propio sale del alto declarado; lo que no, del real", () => {
    // Mínimos de los dibujos y letra de lo que se parte en líneas: del declarado.
    expect(regla(".tb-dona-marco")).toMatch(/var\(--tb-alto-min, 276px\)/);
    expect(regla(".tb-radar-marco")).toMatch(/var\(--tb-alto-min, 276px\)/);
    expect(hoja).toMatch(/--tb-paso-min:\s*calc\(\(var\(--tb-alto-min, 276px\) - 112px\)/);
    // La letra de las barras, la múltiple y el ranking sale del alto declarado con seis filas de referencia, no del número
    // de filas del bloque: dos bloques de distribución del mismo alto se escriben con la misma letra (2026-12-08).
    expect(hoja).toMatch(/--tb-paso-letra:\s*calc\(\(var\(--tb-alto-min, 276px\) - 112px\) \/ 6\)/);
    expect(hoja).toMatch(/--tb-barra-rot-tamano:\s*clamp\(var\(--pulso-type-body-size\), calc\(var\(--tb-paso-letra\) \* 0\.3\), 16px\)/);
    expect(hoja).toMatch(/--tb-barra-cifra-tamano:\s*clamp\(var\(--pulso-type-body-size\), calc\(var\(--tb-paso-letra\) \* 0\.36\), 18px\)/);
    expect(hoja).not.toMatch(/--tb-barra-(rot|cifra)-tamano:[^;]*--tb-(paso|paso-min)\)/);
    expect(hoja).not.toMatch(/min-height:[^;]*--tb-alto-px/);
    // Grosor de la barra y cifra, que no se parten: del real.
    expect(hoja).toMatch(/--tb-paso:\s*calc\(\(var\(--tb-alto-px, 276px\) - 112px\)/);
    expect(hoja).toMatch(/\.tb-barras\[data-rotulos="cortos"\] \{ --tb-paso-min: var\(--tb-paso\); \}/);
  });
});
