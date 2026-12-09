/**
 * Poda de la hoja del visor publicado (tope de 360 kB comprimido, ADR 0151 §11).
 *
 * Las hojas del tablero y de los tokens se escriben para toda la app; el visor solo alcanza una parte. Al cerrar el
 * paquete se leen los módulos que de verdad entraron y se quita de `visor.css`, de forma conservadora:
 *
 * - propiedades `--x` que ningún `var(--x)` de la hoja ni ningún texto de esos módulos nombra;
 * - `@keyframes` que ninguna `animation` ni texto de esos módulos nombra;
 * - reglas cuyo selector exige una clase que no aparece, ni entera ni como prefijo de una clase armada en código,
 *   en ningún módulo del compilado ni en `index.html`.
 *
 * Ante la duda se conserva. No toca a la hoja de la app: solo corre en la compilación del visor.
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Plugin } from "vite";

type Nodo = { type: string; name?: string; selector?: string; prop?: string; value?: string; nodes?: Nodo[]; remove: () => void; walk: (fn: (n: Nodo) => void) => void; walkRules: (fn: (n: Nodo) => void) => void; walkDecls: (fn: (n: Nodo) => void) => void; walkAtRules: (fn: (n: Nodo) => void) => void };
type PostCss = { parse: (css: string) => Nodo & { toString: () => string } };

const requireDesdeVite = (): PostCss => {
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
        for (const id of Object.keys(pieza.modules)) {
          if (!id.startsWith("/") || id.includes("node_modules") || /\.css($|\?)/.test(id)) continue;
          try {
            textos.push(readFileSync(id.split("?")[0], "utf8"));
          } catch {
            /* módulo virtual: no aporta texto */
          }
        }
        textos.push(pieza.code);
      }
      const hoja = Object.values(bundle).find((p) => p.type === "asset" && p.fileName.endsWith(".css"));
      if (!hoja || hoja.type !== "asset") return;
      const corpus = textos.join("\n");
      const css = String(hoja.source);
      const raiz = requireDesdeVite().parse(css);

      const usadasEnLaHoja = new Set<string>();
      raiz.walkDecls((d) => {
        for (const m of String(d.value).matchAll(/var\(\s*(--[\w-]+)/g)) usadasEnLaHoja.add(m[1]);
        if (/^animation/.test(String(d.prop))) for (const m of String(d.value).matchAll(/[\w-]+/g)) usadasEnLaHoja.add(m[0]);
      });

      raiz.walkDecls((d) => {
        const p = String(d.prop);
        if (p.startsWith("--") && !usadasEnLaHoja.has(p) && !corpus.includes(p)) d.remove();
      });
      raiz.walkAtRules((a) => {
        if (/keyframes$/.test(String(a.name)) && !usadasEnLaHoja.has(String(a.selector ?? "")) && !corpus.includes(String((a as unknown as { params: string }).params))) a.remove();
      });

      const claseViva = (c: string): boolean => {
        if (corpus.includes(c)) return true;
        // Clase armada en código: `tb-algo-${x}` deja el prefijo `tb-algo-` en el texto.
        for (let i = c.lastIndexOf("-"); i > 3; i = c.lastIndexOf("-", i - 1)) if (corpus.includes(c.slice(0, i + 1))) return true;
        return false;
      };
      raiz.walkRules((r) => {
        const parent = (r as unknown as { parent?: Nodo }).parent;
        if (parent?.type === "atrule" && /keyframes$/.test(String(parent.name))) return;
        const podado = podarSelector(String(r.selector), claseViva);
        if (podado === null) r.remove();
        else r.selector = podado;
      });
      raiz.walk((n) => {
        if (n.type === "atrule" && n.nodes && n.nodes.length === 0 && /^(media|supports|layer)$/.test(String(n.name))) n.remove();
      });
      hoja.source = raiz.toString();
    },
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
