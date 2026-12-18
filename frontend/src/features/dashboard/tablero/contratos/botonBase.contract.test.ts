import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Un `<button>` propio del tablero no hereda a medias la regla global de botones.**
 *
 * `app/theme.css` pone degradado, borde, brillo, sombra, texto centrado y un salto al pasar el puntero en todo
 * `button`. El módulo ya lo había anulado por separado en tres hojas (`menu.css`, `tarjeta.css`, `controles.css`)
 * y en otras no: de ahí los halos, los rótulos cortados y los segmentados grises. `estilos/botonBase.css` lo quita
 * una vez para las clases de Diseño, el editor, la barra, Armar, el lector y la sala.
 *
 * Un `<button>` nuevo usa `PulsoButton`, suma su clase a esa hoja o la anula en la suya (una regla de la clase sola con
 * borde, fondo y sombra, como las de la sala, que llevan sus propias medidas). Los del tablero publicado se miran igual:
 * ahí no hay regla global ni base, así que su clase tiene que vestirse entera.
 */

const TABLERO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VISOR = path.resolve(TABLERO, "../../../visor-tablero");
const leer = (rel: string) => readFileSync(path.join(TABLERO, rel), "utf8");
const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "");

/** Disparador del desplegable del kit: su hoja (`kit-inputs.css`) lo viste entero. */
const DEL_KIT = new Set(["pulso-select-trigger"]);

/** Botones cuya clase no es un texto al principio del atributo: archivo y clase que se lee en él. */
const SIN_CLASE_LITERAL: Record<string, number> = {
  "bloques/Mapa.tsx": 1, // .tb-mapa-medida > button
  "lector/publicado/PantallaCompleta.tsx": 1, // className ?? "tb-lector-boton"
  "vista/opcion/MenuDeOpcion.tsx": 1, // tb-menu-item o tb-menu-ficha
};

/** Etiquetas de apertura `<button ...>` de una fuente, con sus llaves balanceadas. */
export function botonesDe(fuente: string): string[] {
  const s = fuente.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...s.matchAll(/<button\b/g)].map((m) => {
    let llaves = 0;
    let i = m.index + m[0].length;
    for (; i < s.length; i += 1) {
      const c = s[i];
      if (c === "{") llaves += 1;
      else if (c === "}") llaves -= 1;
      else if (c === ">" && llaves === 0) break;
    }
    return s.slice(m.index, i);
  });
}

/** Primera clase literal del botón, o `null` si el atributo no empieza por un texto. */
export function primeraClase(apertura: string): string | null {
  return /className=(?:"|\{`)([\w-]+)/.exec(apertura)?.[1] ?? null;
}

function archivos(dir: string, vale: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "arnes" ? [] : archivos(completo, vale);
    return vale.test(e.name) && !/\.test\.tsx$/.test(e.name) ? [completo] : [];
  });
}

/** Las clases de cada lista `button:where(...)` de la hoja, en su orden. */
export function listasDeLaBase(css: string): string[][] {
  return [...sinComentarios(css).matchAll(/button:where\(([^)]*)\)/g)].map((m) => m[1].split(",").map((x) => x.trim().replace(/^\./, "")).filter(Boolean));
}

/** Clases que su propia hoja anula: una regla de la clase sola que declara borde, fondo y sombra. */
export function anuladasEnSuHoja(hojas: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const css of hojas) {
    for (const [, selectores, cuerpo] of sinComentarios(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(^|[;\s])border\s*:/.test(cuerpo) || !/(^|[;\s])background\s*:/.test(cuerpo) || !/(^|[;\s])box-shadow\s*:/.test(cuerpo)) continue;
      for (const sel of selectores.split(",")) {
        const c = /^\.([\w-]+)$/.exec(sel.trim())?.[1];
        if (c) out.add(c);
      }
    }
  }
  return out;
}

const hoja = leer("estilos/botonBase.css");
/** La lista de la base: clases sueltas y, aparte, los botones sin clase propia (`.tb-segmentado > button`). */
const LISTA = listasDeLaBase(hoja)[0];
const BASE = new Set(LISTA.filter((c) => !c.includes(" ")));
const SIN_CLASE = LISTA.filter((c) => c.includes(" "));

describe("base de los botones propios del tablero", () => {
  it("la regla global trae lo que la base anula", () => {
    const tema = readFileSync(path.resolve(TABLERO, "../../../app/theme.css"), "utf8");
    // Desde el 18 dic 2026 la regla global es plana (sin degradado), pero sigue poniendo fondo, borde, una sola línea y
    // sombra: la base del tablero los sigue anulando.
    expect(tema).toMatch(/\nbutton\s*\{[^}]*background:[^}]*white-space:\s*nowrap[^}]*box-shadow/);
    // El hover global ya no eleva el botón (subirlo 1 px lo sacaba de debajo del puntero y parpadeaba).
    expect(tema.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/button:where\(:hover[^{]*\{\s*transform:\s*translateY/);
  });

  it("la base anula fondo, borde, sombra, texto centrado, una sola línea y el salto, con la especificidad de la global", () => {
    const limpia = sinComentarios(hoja);
    for (const d of ["background: none", "border: 0", "box-shadow: none", "text-align: start", "justify-content: flex-start", "white-space: normal", "min-height: 0", "transform: none"]) {
      expect(limpia, d).toContain(d);
    }
    expect(limpia).not.toMatch(/!important/);
    // Todo selector es `button:where(...)`: (0,0,1). Una clase fuera de `:where` ganaría a las hojas del módulo.
    for (const s of limpia.split("}").map((r) => r.split("{")[0].trim()).filter(Boolean)) expect(s).toMatch(/^button(:where\([\s\S]*?\))+$/);
    const listas = listasDeLaBase(hoja).filter((l) => l[0]?.startsWith("tablero-"));
    expect(listas).toHaveLength(2);
    expect(listas[1]).toEqual(listas[0]);
  });

  it("en el tablero publicado, sin regla global, cada botón del lector y de la sala dice su fondo, su borde y su letra", () => {
    const css = sinComentarios(["bloques/bloques.css", "vista/barraFiltros.css", "lector/publicado/lector.css", "vista/lectura.css", "vista/presentacion.css"].map(leer).join("\n"));
    const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].split(",").map((x) => x.trim()), cuerpo: m[2] }));
    for (const c of ["tb-lector-boton", "tb-ficha", "tb-filtros-mas-boton", "tb-filtros-ampliar", "tb-opcion", "tb-filtros-quitar", "tb-segmentado > button", "tb-mapa-medida > button", "tb-lectura-rec-explorar", "tb-vista-abrir", "tb-pres-b", "tb-pres-rejilla-escena"]) {
      const cuerpo = reglas.filter((r) => r.sel.includes(`.${c}`)).map((r) => r.cuerpo).join(";");
      // La base deja partir el texto: el rótulo de un botón va en una línea y lo dice su clase (el de la rejilla, en dos).
      if (!["tb-vista-abrir", "tb-pres-rejilla-escena"].includes(c)) expect(cuerpo, `${c}: una línea`).toMatch(/white-space:\s*nowrap/);
      for (const p of ["border", "background", "font", "color"]) expect(cuerpo, `${c}: ${p}`).toMatch(new RegExp(`(^|[;\\s])${p}\\s*:`));
    }
  });

  it("el botón principal del lector no pierde su texto al pasar el puntero", () => {
    const lector = sinComentarios(leer("lector/publicado/lector.css"));
    const reglas = [...lector.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes(".is-principal:hover"));
    expect(reglas).toHaveLength(1);
    // El tono de foco es un azul al 15 %: con el texto claro encima queda en 1.35 a 1.
    expect(reglas[0][2]).not.toContain("--pulso-primary-focus");
    expect(reglas[0][2]).toMatch(/background:\s*color-mix\(in srgb, var\(--pulso-primary\) (8[5-9]|9\d)%, black\)/);
  });

  it("la hoja del módulo la carga", () => {
    expect(leer("TableroModulo.tsx")).toContain('import "./estilos/botonBase.css";');
  });

  it("el detector se pone rojo con un botón nuevo", () => {
    const fuente = '<button type="button" className="tablero-nuevo" onClick={() => a > b}>x</button><button className={`tablero-pestana${a ? " is-activa" : ""}`}>y</button>';
    const clases = botonesDe(fuente).map(primeraClase);
    expect(clases).toEqual(["tablero-nuevo", "tablero-pestana"]);
    expect(clases.filter((c) => c !== null && !BASE.has(c))).toEqual(["tablero-nuevo"]);
  });

  it("una clase se da por anulada solo con borde, fondo y sombra en una regla suya", () => {
    const css = ".a { border: 0; background: none; box-shadow: none; } .b { border: 0; background: none; } .c .d { border: 0; background: none; box-shadow: none; } .e:hover { border: 0; background: none; box-shadow: none; }";
    expect([...anuladasEnSuHoja([css])]).toEqual(["a"]);
  });

  it("todo botón propio del tablero y del tablero publicado está en la base, es del kit o se anula en su hoja", () => {
    const nuevos: string[] = [];
    const sinClase: Record<string, number> = {};
    const usadas = new Set<string>();
    let total = 0;
    const anuladas = anuladasEnSuHoja([...archivos(TABLERO, /\.css$/), ...archivos(VISOR, /\.css$/)].map((f) => readFileSync(f, "utf8")));
    for (const f of [...archivos(TABLERO, /\.tsx$/), ...archivos(VISOR, /\.tsx$/)]) {
      const rel = path.relative(TABLERO, f).split(path.sep).join("/");
      for (const b of botonesDe(readFileSync(f, "utf8"))) {
        total += 1;
        const c = primeraClase(b);
        if (c === null) sinClase[rel] = (sinClase[rel] ?? 0) + 1;
        else if (BASE.has(c) || DEL_KIT.has(c) || anuladas.has(c)) usadas.add(c);
        else nuevos.push(`${rel}: ${c}`);
      }
    }
    expect(total).toBeGreaterThan(70);
    // La pestaña del tablero publicado es la de la envoltura que comparte con la Vista previa.
    expect([...usadas], "se miran también los botones del tablero publicado").toContain("tb-env-pestana");
    expect(nuevos, "Usa PulsoButton o suma la clase a estilos/botonBase.css.").toEqual([]);
    for (const [rel, n] of Object.entries(sinClase)) expect(n, `${rel}: un <button> sin clase literal`).toBeLessThanOrEqual(SIN_CLASE_LITERAL[rel] ?? 0);
    const fuentes = archivos(TABLERO, /\.tsx$/).map((f) => readFileSync(f, "utf8")).join("\n");
    expect(SIN_CLASE.filter((c) => !fuentes.includes(`"${c.split(" ")[0]}"`)), "grupos de la base que ya no existen").toEqual([]);
    expect([...BASE].filter((c) => !usadas.has(c)), "clases de la base que ya no usa ningún botón").toEqual([]);
  });
});
