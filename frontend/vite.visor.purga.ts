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
        const partes = String(r.selector).split(",");
        const vivos = partes.filter((s) => [...s.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].every((m) => claseViva(m[1])));
        if (vivos.length === 0) r.remove();
        else if (vivos.length < partes.length) r.selector = vivos.join(",");
      });
      raiz.walk((n) => {
        if (n.type === "atrule" && n.nodes && n.nodes.length === 0 && /^(media|supports|layer)$/.test(String(n.name))) n.remove();
      });
      hoja.source = raiz.toString();
    },
  };
}
