/**
 * Poda de la hoja del visor publicado (tope de 360 kB comprimido, ADR 0151 §11).
 *
 * Las hojas del tablero y de los tokens se escriben para toda la app; el visor solo alcanza una parte. Al cerrar el
 * paquete se lee el código compilado, que ya no trae comentarios ni módulos sin uso, y se quita de `visor.css`, de forma conservadora:
 *
 * - reglas cuyo selector exige una clase que no aparece, ni entera ni armada, en el código compilado;
 * - propiedades `--x` que ningún `var(--x)` de lo que queda ni el código nombra, también las que solo servían a otra
 *   propiedad quitada;
 * - `@keyframes` que ninguna `animation` de lo que queda ni el código nombra, y las reglas que se quedan vacías.
 *
 * Ante la duda se conserva. No toca a la hoja de la app: solo corre en la compilación del visor.
 */

import { createRequire } from "node:module";
import type { Plugin } from "vite";

type Nodo = { type: string; name?: string; selector?: string; prop?: string; value?: string; nodes?: Nodo[]; remove: () => void; walk: (fn: (n: Nodo) => void) => void; walkRules: (fn: (n: Nodo) => void) => void; walkDecls: (fn: (n: Nodo) => void) => void; walkAtRules: (fn: (n: Nodo) => void) => void };
type PostCss = { parse: (css: string) => Nodo & { toString: () => string } };

export const requireDesdeVite = (): PostCss => {
  const r = createRequire(import.meta.url);
  return createRequire(r.resolve("vite"))("postcss") as PostCss;
};

export function podarHojaDelVisor(): Plugin {
  return {
    name: "visor-poda-de-la-hoja",
    apply: "build",
    enforce: "post",
    generateBundle(_opciones, bundle) {
      const textos: string[] = [];
      for (const pieza of Object.values(bundle)) {
        if (pieza.type !== "chunk") continue;
        textos.push(pieza.code);
      }
      const hoja = Object.values(bundle).find((p) => p.type === "asset" && p.fileName.endsWith(".css"));
      if (!hoja || hoja.type !== "asset") return;
      const corpus = textos.join("\n");
      const css = String(hoja.source);
      const raiz = requireDesdeVite().parse(css);

      const claseViva = clasesDelCodigo(corpus);
      raiz.walkRules((r) => {
        const parent = (r as unknown as { parent?: Nodo }).parent;
        if (parent?.type === "atrule" && /keyframes$/.test(String(parent.name))) return;
        const podado = podarSelector(String(r.selector), claseViva);
        if (podado === null) r.remove();
        else r.selector = podado;
      });
      quitarAnimacionesSinUso(raiz, corpus);
      quitarPropiedadesSinUso(raiz, corpus);
      hoja.source = raiz.toString();
    },
  };
}

/** Quita los `@keyframes` que ninguna `animation` de la hoja ni el código nombra; los que la hoja usa se quedan. */
export function quitarAnimacionesSinUso(raiz: Nodo, codigo: string): void {
  const usadas = new Set<string>();
  raiz.walkDecls((d) => {
    if (/^(-webkit-)?animation(-name)?$|^--/.test(String(d.prop))) for (const m of String(d.value).matchAll(/[\w-]+/g)) usadas.add(m[0]);
  });
  raiz.walkAtRules((a) => {
    const nombre = String((a as unknown as { params: string }).params);
    if (/keyframes$/.test(String(a.name)) && !usadas.has(nombre) && !codigo.includes(nombre)) a.remove();
  });
}

/**
 * Quita de la hoja, ya sin las reglas muertas, las propiedades `--x` que nadie nombra y las reglas que se quedan
 * vacías. Repite hasta que no sale nada más: al irse una propiedad puede quedar sin uso la que su valor leía.
 */
export function quitarPropiedadesSinUso(raiz: Nodo, codigo: string): void {
  for (let quitadas = -1; quitadas !== 0; ) {
    quitadas = 0;
    const usadas = new Set<string>();
    raiz.walkDecls((d) => {
      for (const m of String(d.value).matchAll(/var\(\s*(--[\w-]+)/g)) usadas.add(m[1]);
    });
    raiz.walkDecls((d) => {
      const p = String(d.prop);
      if (p.startsWith("--") && !usadas.has(p) && !codigo.includes(p)) {
        d.remove();
        quitadas++;
      }
    });
  }
  raiz.walkRules((r) => {
    if (r.nodes?.length === 0) r.remove();
  });
  raiz.walkAtRules((a) => {
    if (a.nodes?.length === 0 && /^(media|supports|layer)$/.test(String(a.name))) a.remove();
  });
}

/**
 * Dice si el código compilado puede poner una clase: la nombra entera, o la arma con un prefijo que termina el literal
 * (`tb-algo-${x}`, "tb-algo-" + x) o con un sufijo pegado a una base que también nombra (`${base}-titulo`). Un prefijo
 * que solo aparece dentro de otra clase no cuenta: `tb-algo-pie` no mantiene viva a `tb-algo-cab`.
 */
export function clasesDelCodigo(codigo: string): (clase: string) => boolean {
  return (clase) => {
    if (codigo.includes(clase)) return true;
    for (let i = clase.lastIndexOf("-"); i > 3; i = clase.lastIndexOf("-", i - 1)) {
      const prefijo = clase.slice(0, i + 1);
      if (['"', "'", "`", "${"].some((fin) => codigo.includes(prefijo + fin))) return true;
      const sufijo = clase.slice(i);
      if (codigo.includes(clase.slice(0, i)) && ["}", '"', "'", "`"].some((ini) => codigo.includes(ini + sufijo))) return true;
    }
    return false;
  };
}

/** Parte un selector por sus comas de primer nivel: las de `:is(.a, .b)` o `:not(.a, .b)` quedan dentro de su parte. */
export function partesDelSelector(selector: string): string[] {
  const partes: string[] = [];
  let hondo = 0;
  let desde = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === "(" || c === "[") hondo++;
    else if (c === ")" || c === "]") hondo = Math.max(0, hondo - 1);
    else if (c === "," && hondo === 0) {
      partes.push(selector.slice(desde, i));
      desde = i + 1;
    }
  }
  partes.push(selector.slice(desde));
  return partes;
}

/** Las clases que una parte exige: las de fuera de paréntesis. Las de `:is()`, `:where()`, `:not()` o `:has()` no se
 *  exigen (una alternativa muerta de `:is()` no mata a las otras; una clase muerta en `:not()` no impide nada). */
function clasesExigidas(parte: string): string[] {
  let afuera = "";
  let hondo = 0;
  for (const c of parte) {
    if (c === "(") hondo++;
    else if (c === ")") hondo = Math.max(0, hondo - 1);
    else if (hondo === 0) afuera += c;
  }
  return [...afuera.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
}

/**
 * Lo que queda de un selector tras quitar las partes que exigen una clase muerta, o `null` si no queda ninguna. Partir
 * por toda coma rompía `:is(.tb-segmentado, .tb-mapa-medida) > button.is-activo`: quedaba `.tb-mapa-medida) > button…`,
 * un selector inválido que el navegador descarta entero (el segmentado del mapa publicado perdía la opción elegida).
 */
export function podarSelector(selector: string, claseViva: (clase: string) => boolean): string | null {
  const partes = partesDelSelector(selector);
  const vivas = partes.filter((p) => clasesExigidas(p).every(claseViva));
  if (vivas.length === 0) return null;
  return vivas.length === partes.length ? selector : vivas.join(",");
}
