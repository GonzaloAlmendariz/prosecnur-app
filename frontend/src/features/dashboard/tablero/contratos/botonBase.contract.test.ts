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
 * una vez para las clases de Diseño, el editor y la barra.
 *
 * Un `<button>` nuevo usa `PulsoButton`, suma su clase a esa hoja o la anula en la suya (una regla de la clase sola con
 * borde, fondo y sombra, como las de la sala, que llevan sus propias medidas). Las clases de las demás superficies (Armar,
 * lector publicado y sala) están en `PENDIENTES`: la lista solo puede achicarse.
 */

const TABLERO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => readFileSync(path.join(TABLERO, rel), "utf8");
const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "");

/** Disparador del desplegable del kit: su hoja (`kit-inputs.css`) lo viste entero. */
const DEL_KIT = new Set(["pulso-select-trigger"]);

/** Clases de otras superficies que todavía no entran en la base, por la primera clase del botón. */
const PENDIENTES = new Set([
  // Armar un recorrido
  "tablero-arm-fondo",
  "tablero-arm-pieza",
  "tablero-arm-tarjeta-boton",
  "tablero-arm-opcion",
  "tablero-arm-guion-boton",
  "tablero-arm-guion-nueva",
  "tablero-arm-plano-bloque",
  "tablero-rec-tira-boton",
  "tablero-rec-tira-nueva",
  // Lector publicado
  "tb-ficha",
  "tb-lector-boton",
  "tb-resaltado-quitar",
  "tb-vista-abrir",
  "tb-vista-icono",
  "tb-filtros-mas-boton",
  "tb-filtros-quitar",
  "tb-lectura-rec-explorar",
  // Sala
  "tb-tarj-ficha",
  "tb-tarj-cerrar",
  "tb-vivo-b",
  "tb-pres-b",
  "tb-pres-rejilla-escena",
  "tb-menu-volver",
  "tb-menu-item",
]);

/** Botones cuya clase no es un texto al principio del atributo: archivo y clase que se lee en él. */
const SIN_CLASE_LITERAL: Record<string, number> = {
  "bloques/Mapa.tsx": 1, // .tb-mapa-medida > button
  "lector/publicado/PantallaCompleta.tsx": 1, // className ?? "tb-lector-boton"
  "vista/BarraFiltros.tsx": 1, // .tb-segmentado > button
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
const BASE = new Set(listasDeLaBase(hoja)[0]);

describe("base de los botones propios del tablero", () => {
  it("la regla global trae lo que la base anula", () => {
    const tema = readFileSync(path.resolve(TABLERO, "../../../app/theme.css"), "utf8");
    expect(tema).toMatch(/\nbutton\s*\{[^}]*linear-gradient[^}]*white-space:\s*nowrap[^}]*box-shadow/);
    expect(tema).toMatch(/button:where\(:hover[^{]*\{\s*transform:\s*translateY\(-1px\)/);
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

  it("la hoja del módulo la carga", () => {
    expect(leer("TableroModulo.tsx")).toContain('import "./estilos/botonBase.css";');
  });

  it("el detector se pone rojo con un botón nuevo", () => {
    const fuente = '<button type="button" className="tablero-nuevo" onClick={() => a > b}>x</button><button className={`tablero-pestana${a ? " is-activa" : ""}`}>y</button>';
    const clases = botonesDe(fuente).map(primeraClase);
    expect(clases).toEqual(["tablero-nuevo", "tablero-pestana"]);
    expect(clases.filter((c) => c !== null && !BASE.has(c) && !PENDIENTES.has(c))).toEqual(["tablero-nuevo"]);
  });

  it("una clase se da por anulada solo con borde, fondo y sombra en una regla suya", () => {
    const css = ".a { border: 0; background: none; box-shadow: none; } .b { border: 0; background: none; } .c .d { border: 0; background: none; box-shadow: none; } .e:hover { border: 0; background: none; box-shadow: none; }";
    expect([...anuladasEnSuHoja([css])]).toEqual(["a"]);
  });

  it("todo botón propio del tablero está en la base, es del kit o está pendiente en otra superficie", () => {
    const nuevos: string[] = [];
    const sinClase: Record<string, number> = {};
    const usadas = new Set<string>();
    let total = 0;
    const anuladas = anuladasEnSuHoja(archivos(TABLERO, /\.css$/).map((f) => readFileSync(f, "utf8")));
    for (const f of archivos(TABLERO, /\.tsx$/)) {
      const rel = path.relative(TABLERO, f).split(path.sep).join("/");
      for (const b of botonesDe(readFileSync(f, "utf8"))) {
        total += 1;
        const c = primeraClase(b);
        if (c === null) sinClase[rel] = (sinClase[rel] ?? 0) + 1;
        else if (BASE.has(c) || DEL_KIT.has(c) || PENDIENTES.has(c) || anuladas.has(c)) usadas.add(c);
        else nuevos.push(`${rel}: ${c}`);
      }
    }
    expect(total).toBeGreaterThan(40);
    expect(nuevos, "Usa PulsoButton o suma la clase a estilos/botonBase.css.").toEqual([]);
    for (const [rel, n] of Object.entries(sinClase)) expect(n, `${rel}: un <button> sin clase literal`).toBeLessThanOrEqual(SIN_CLASE_LITERAL[rel] ?? 0);
    expect([...BASE].filter((c) => !usadas.has(c)), "clases de la base que ya no usa ningún botón").toEqual([]);
  });
});
