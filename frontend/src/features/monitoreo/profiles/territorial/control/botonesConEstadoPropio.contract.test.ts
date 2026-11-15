// M3 (zonas de Monitoreo territorial, 2026-11-15): las 150 baldosas de Control > Reportes salían blancas. La regla
// general de botones de monitoreo.css (`.mon-page .pulso-panel button:not(...)`, especificidad 0,3,1) fija fondo,
// borde y color, y le ganaba a `.mon-rep-baldosa.is-*` (0,2,0) desde que el bloque es un Panel del kit. La leyenda
// sí se pintaba porque no es un botón, y por eso el gate visual no lo veía.
//
// M13 (misma fecha): el mismo choque tapaba otros botones de todo el modo territorial (capítulos y alternar de la
// historia de la UMP, capas del mapa de casos, botones de Faltante e Insumos, opciones de fase, filas de
// conciliación). La regla general deja de llevar una lista de clases que crece: excluye a todo botón con
// `data-estilo-propio`, y el contrato exige ese atributo a cada botón de `profiles/territorial` cuya clase pinta
// un estado propio (`.clase.is-*` o `[aria-pressed]`) que la regla general le taparía.
//
// Lectura textual del CSS y del TSX: happy-dom no resuelve la cascada con fiabilidad.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const TERRITORIAL = path.resolve(aqui, "..");
const MONITOREO_CSS = path.resolve(aqui, "../../../monitoreo.css");
const PROPIEDADES = ["background", "background-color", "border", "border-color", "border-style", "color"] as const;
const ATRIBUTO = "data-estilo-propio";

type Especificidad = [number, number, number];
type Regla = { selector: string; propiedades: Set<string>; archivo: string };
type Boton = { archivo: string; clases: Set<string>; conAtributo: boolean };

const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

function archivos(dir: string, extension: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) return entrada.name === "__tests__" ? [] : archivos(ruta, extension);
    return entrada.name.endsWith(extension) && !/\.test\.tsx?$/.test(entrada.name) ? [ruta] : [];
  });
}

/** Reglas hoja (sin anidar) con sus selectores separados; los bloques @media se recorren por dentro. */
function reglas(css: string, archivo: string): Regla[] {
  const out: Regla[] = [];
  for (const m of sinComentarios(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const propiedades = new Set(
      [...m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((p) => p[1]).filter((p) => (PROPIEDADES as readonly string[]).includes(p)),
    );
    if (!propiedades.size) continue;
    for (const selector of m[1].split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean)) out.push({ selector, propiedades, archivo });
  }
  return out;
}

const comparar = (a: Especificidad, b: Especificidad) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Especificidad de un selector: `:where()` vale 0 y `:not()/:is()/:has()` valen su argumento más específico. */
function especificidad(selector: string): Especificidad {
  const total: Especificidad = [0, 0, 0];
  let resto = selector.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "");
  resto = resto.replace(/:(?:not|is|has)\(((?:[^()]|\([^()]*\))*)\)/g, (_m, args: string) => {
    const mejor = args.split(/,(?![^[]*\])/).map((a) => especificidad(a.trim())).sort(comparar).pop() ?? [0, 0, 0];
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
function reglasGenerales(): Array<Regla & { clasesExcluidas: Set<string>; excluyeAtributo: boolean }> {
  return reglas(fs.readFileSync(MONITOREO_CSS, "utf8"), "monitoreo.css")
    .filter((r) => /\.mon-page \.pulso-panel button(?::not\(|$|:hover|:disabled)/.test(r.selector) && !/button[.#[]/.test(r.selector))
    .map((r) => {
      const excluidas = r.selector.match(/button:not\(((?:[^()]|\([^()]*\))*)\)/)?.[1] ?? "";
      return {
        ...r,
        clasesExcluidas: new Set([...excluidas.matchAll(/\.([\w-]+)/g)].map((m) => m[1])),
        excluyeAtributo: new RegExp(`\\[${ATRIBUTO}\\]`).test(excluidas),
      };
    });
}

/** Fin de la etiqueta de apertura que empieza en `inicio`, sin cortar en el `>` de un `=>` dentro de llaves. */
function finDeEtiqueta(tsx: string, inicio: number): number {
  let llaves = 0;
  let comilla = "";
  for (let i = inicio; i < tsx.length; i += 1) {
    const c = tsx[i];
    if (comilla) {
      if (c === comilla && tsx[i - 1] !== "\\") comilla = "";
      continue;
    }
    if (c === "{") llaves += 1;
    else if (c === "}") llaves -= 1;
    else if (llaves === 0 && (c === "\"" || c === "'")) comilla = c;
    else if (llaves === 0 && c === ">") return i;
  }
  return tsx.length;
}

/** Valor de `className=` dentro de una etiqueta: el literal entre comillas o la expresión entre llaves. */
function valorDeClassName(etiqueta: string): string {
  const inicio = etiqueta.search(/\bclassName=/);
  if (inicio < 0) return "";
  let i = inicio + "className=".length;
  if (etiqueta[i] === "\"") return etiqueta.slice(i + 1, etiqueta.indexOf("\"", i + 1));
  if (etiqueta[i] !== "{") return "";
  let llaves = 0;
  const desde = i;
  for (; i < etiqueta.length; i += 1) {
    if (etiqueta[i] === "{") llaves += 1;
    else if (etiqueta[i] === "}" && --llaves === 0) break;
  }
  return etiqueta.slice(desde + 1, i);
}

/** Todos los `<button>` del modo territorial, con sus clases (en literal o devueltas por una función local). */
function botones(): Boton[] {
  const out: Boton[] = [];
  for (const archivo of archivos(TERRITORIAL, ".tsx")) {
    const tsx = fs.readFileSync(archivo, "utf8");
    for (const m of tsx.matchAll(/<button\b/g)) {
      const etiqueta = tsx.slice(m.index, finDeEtiqueta(tsx, m.index));
      const valor = valorDeClassName(etiqueta);
      const clases = new Set<string>(valor.match(/(?<![\w$.-])[a-z][\w-]*/g) ?? []);
      for (const llamada of valor.matchAll(/\b(\w+)\(/g)) {
        const cuerpo = tsx.match(new RegExp(`function ${llamada[1]}\\b[\\s\\S]*?\\n}`))?.[0] ?? "";
        for (const c of cuerpo.match(/mon-[\w-]+/g) ?? []) clases.add(c);
      }
      out.push({ archivo: path.relative(TERRITORIAL, archivo), clases, conAtributo: new RegExp(`\\b${ATRIBUTO}\\b`).test(etiqueta) });
    }
  }
  return out;
}

/** Selectores de estado (`.clase.is-x` o `[aria-pressed]`) de los CSS del modo que pintan una clase de botón. */
function estadosDeBoton(clasesDeBoton: Set<string>): Array<Regla & { clase: string }> {
  const css = [...archivos(TERRITORIAL, ".css"), path.resolve(TERRITORIAL, "territorialProfile.css")];
  return [...new Set(css)]
    .flatMap((archivo) => reglas(fs.readFileSync(archivo, "utf8"), path.relative(TERRITORIAL, archivo)))
    .flatMap((r) => {
      const ultimo = r.selector.split(/[\s>+~]+/).pop() ?? "";
      if (!/\.is-[\w-]+|\[aria-pressed/.test(ultimo)) return [];
      const clase = (ultimo.match(/\.([\w-]+)/g) ?? []).map((c) => c.slice(1)).find((c) => !c.startsWith("is-") && clasesDeBoton.has(c));
      return clase ? [{ ...r, clase }] : [];
    });
}

const compartePropiedad = (estado: Set<string>, general: Set<string>) =>
  [...estado].some((p) => general.has(p) || (p.startsWith("border") && general.has("border")) || (p.startsWith("background") && general.has("background")));

/** "selector de estado (archivo) en botón de archivo.tsx" por cada estado que la regla general taparía. */
function tapados(): string[] {
  const todos = botones();
  const estados = estadosDeBoton(new Set(todos.flatMap((b) => [...b.clases])));
  const out = new Set<string>();
  for (const general of reglasGenerales()) {
    for (const estado of estados) {
      if (!compartePropiedad(estado.propiedades, general.propiedades)) continue;
      if (general.clasesExcluidas.has(estado.clase)) continue;
      if (comparar(especificidad(estado.selector), especificidad(general.selector)) > 0) continue;
      for (const boton of todos.filter((b) => b.clases.has(estado.clase))) {
        if (general.excluyeAtributo && boton.conAtributo) continue;
        out.add(`${estado.selector} (${estado.archivo}) en un botón de ${boton.archivo}`);
      }
    }
  }
  return [...out].sort();
}

describe("Territorial: la regla general de botones no tapa los estados propios", () => {
  it("cuenta la especificidad como el navegador", () => {
    expect(especificidad(".mon-page .pulso-panel button:not(.pulso-button, .pulso-switch)")).toEqual([0, 3, 1]);
    expect(especificidad(".mon-page .pulso-panel button:not(.pulso-button, .pulso-switch, [data-estilo-propio])")).toEqual([0, 3, 1]);
    expect(especificidad(".mon-rep-baldosa.is-un-parte")).toEqual([0, 2, 0]);
    expect(especificidad(":where(.mon-page .pulso-panel) button")).toEqual([0, 0, 1]);
    expect(especificidad(".a[aria-pressed=\"true\"]:hover")).toEqual([0, 3, 0]);
  });

  it("lee las etiquetas de botón aunque lleven funciones flecha antes de className", () => {
    const tsx = `<button type="button" onClick={() => a > b} className={\`mon-x is-\${tono}\`} data-estilo-propio>`;
    expect(valorDeClassName(tsx.slice(0, finDeEtiqueta(tsx, 0)))).toBe("`mon-x is-${tono}`");
  });

  it("encuentra la regla general y botones con estado en varias carpetas del modo", () => {
    // La base y el hover pintan fondo, borde o color; la de disabled solo toca opacidad y cursor.
    expect(reglasGenerales().map((r) => /:hover$/.test(r.selector))).toEqual([false, true]);
    const estados = estadosDeBoton(new Set(botones().flatMap((b) => [...b.clases]))).map((e) => e.selector);
    expect(estados).toContain(".mon-rep-baldosa.is-sin-parte");
    expect(estados).toContain(".mon-ump-capitulo[aria-pressed=\"true\"]");
    expect(estados.some((s) => s.startsWith(".mon-falt-boton.is-primario"))).toBe(true);
  });

  it("ningún estado de botón del modo queda tapado por la regla general", () => {
    expect(tapados()).toEqual([]);
  });
});

