// M3 (zonas de Monitoreo territorial, 2026-11-15): las 150 baldosas de Control > Reportes salían blancas. La regla
// general de botones de monitoreo.css (`.mon-page .pulso-panel button:not(...)`, especificidad 0,3,1) fija fondo,
// borde y color, y le ganaba a `.mon-rep-baldosa.is-*` (0,2,0) desde que el bloque es un Panel del kit. La leyenda
// sí se pintaba porque no es un botón, y por eso el gate visual no lo veía.
//
// Contrato: un botón de Control que pinta su estado con `.clase.is-*` queda fuera de la regla general (está en su
// `:not(...)`) o le gana en especificidad. Lectura textual del CSS: happy-dom no resuelve la cascada con fiabilidad.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const MONITOREO_CSS = path.resolve(aqui, "../../../monitoreo.css");
const PROPIEDADES = ["background", "background-color", "border", "border-color", "border-style", "color"] as const;

type Especificidad = [number, number, number];
type Regla = { selector: string; propiedades: Set<string> };

const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Reglas hoja (sin anidar) con sus selectores separados; los bloques @media se recorren por dentro. */
function reglas(css: string): Regla[] {
  const out: Regla[] = [];
  for (const m of sinComentarios(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const propiedades = new Set(
      [...m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((p) => p[1]).filter((p) => (PROPIEDADES as readonly string[]).includes(p)),
    );
    if (!propiedades.size) continue;
    for (const selector of m[1].split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean)) out.push({ selector, propiedades });
  }
  return out;
}

const comparar = (a: Especificidad, b: Especificidad) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Especificidad de un selector: `:where()` vale 0 y `:not()/:is()/:has()` valen su argumento más específico. */
function especificidad(selector: string): Especificidad {
  const total: Especificidad = [0, 0, 0];
  let resto = selector.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "");
  resto = resto.replace(/:(?:not|is|has)\(((?:[^()]|\([^()]*\))*)\)/g, (_m, args: string) => {
    const mejor = args.split(",").map((a) => especificidad(a.trim())).sort(comparar).pop() ?? [0, 0, 0];
    total[0] += mejor[0];
    total[1] += mejor[1];
    total[2] += mejor[2];
    return "";
  });
  const sinAtributos = resto.replace(/\[[^\]]*\]/g, "[]");
  total[0] += (sinAtributos.match(/#[\w-]+/g) ?? []).length;
  total[1] += (sinAtributos.match(/\.[\w-]+|\[\]|:(?!:)[\w-]+/g) ?? []).length;
  total[2] += (sinAtributos.match(/(?:^|[\s>+~])[a-z][\w-]*/gi) ?? []).length + (sinAtributos.match(/::[\w-]+/g) ?? []).length;
  return total;
}

/** Las reglas de monitoreo.css que alcanzan a cualquier botón dentro de un Panel de una página de Monitoreo. */
function reglasGenerales(): Array<Regla & { excluidas: Set<string> }> {
  return reglas(fs.readFileSync(MONITOREO_CSS, "utf8"))
    .filter((r) => /\.mon-page \.pulso-panel button(?::not\(|$|:hover|:disabled)/.test(r.selector) && !/button[.#[]/.test(r.selector))
    .map((r) => ({ ...r, excluidas: new Set([...(r.selector.match(/button:not\(([^)]*)\)/)?.[1] ?? "").matchAll(/\.([\w-]+)/g)].map((m) => m[1])) }));
}

/** Clases que en el TSX de Control van sobre un `<button>`, en literal o devueltas por un `claseDe...()`. */
function clasesDeBoton(): Set<string> {
  const clases = new Set<string>();
  for (const archivo of fs.readdirSync(aqui).filter((f) => f.endsWith(".tsx"))) {
    const tsx = fs.readFileSync(path.join(aqui, archivo), "utf8");
    for (const boton of tsx.matchAll(/<button\b[^>]*?className=(?:"([^"]*)"|\{`([^`]*)`\}|\{(\w+)\()/gs)) {
      const literal = boton[1] ?? boton[2];
      if (literal) for (const c of literal.match(/[a-z][\w-]*/g) ?? []) clases.add(c);
      const funcion = boton[3];
      if (funcion) {
        const cuerpo = tsx.match(new RegExp(`function ${funcion}\\b[\\s\\S]*?\\n}`))?.[0] ?? "";
        for (const c of cuerpo.match(/mon-[\w-]+/g) ?? []) clases.add(c);
      }
    }
  }
  return clases;
}

/** Selectores de estado (`.clase.is-x` o `[aria-pressed]`) de los CSS de Control que pintan un botón. */
function estadosDeBoton(): Array<Regla & { clase: string }> {
  const botones = clasesDeBoton();
  return fs
    .readdirSync(aqui)
    .filter((f) => f.endsWith(".css"))
    .flatMap((f) => reglas(fs.readFileSync(path.join(aqui, f), "utf8")))
    .flatMap((r) => {
      const ultimo = r.selector.split(/[\s>+~]+/).pop() ?? "";
      if (!/\.is-[\w-]+|\[aria-pressed/.test(ultimo)) return [];
      const clase = (ultimo.match(/\.([\w-]+)/g) ?? []).map((c) => c.slice(1)).find((c) => !c.startsWith("is-") && botones.has(c));
      return clase ? [{ ...r, clase }] : [];
    });
}

describe("Control territorial: la regla general de botones no tapa los estados propios", () => {
  it("cuenta la especificidad como el navegador", () => {
    expect(especificidad(".mon-page .pulso-panel button:not(.pulso-button, .pulso-switch)")).toEqual([0, 3, 1]);
    expect(especificidad(".mon-rep-baldosa.is-un-parte")).toEqual([0, 2, 0]);
    expect(especificidad(":where(.mon-page .pulso-panel) button")).toEqual([0, 0, 1]);
    expect(especificidad(".a[aria-pressed=\"true\"]:hover")).toEqual([0, 3, 0]);
  });

  it("encuentra la regla general y los estados de las baldosas", () => {
    // La base y el hover pintan fondo, borde o color; la de disabled solo toca opacidad y cursor.
    expect(reglasGenerales().map((r) => /:hover$/.test(r.selector))).toEqual([false, true]);
    expect(estadosDeBoton().map((e) => e.selector)).toContain(".mon-rep-baldosa.is-sin-parte");
  });

  it("ningún estado de botón de Control queda tapado por la regla general", () => {
    const tapados: string[] = [];
    for (const general of reglasGenerales()) {
      for (const estado of estadosDeBoton()) {
        const comparten = [...estado.propiedades].some((p) => general.propiedades.has(p) || (p.startsWith("border") && general.propiedades.has("border")) || (p.startsWith("background") && general.propiedades.has("background")));
        if (!comparten || general.excluidas.has(estado.clase)) continue;
        if (comparar(especificidad(estado.selector), especificidad(general.selector)) <= 0) tapados.push(`${estado.selector} bajo ${general.selector}`);
      }
    }
    expect(tapados).toEqual([]);
  });
});
