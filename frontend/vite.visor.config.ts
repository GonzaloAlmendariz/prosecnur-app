/**
 * Compilación del visor publicado del tablero (ADR 0151 §11; plan de
 * construcción §3.3). Un programa aparte de la app: su raíz es
 * `src/visor-tablero`, sale a `api/inst/visor` y no se versiona.
 *
 * - `base: "./"`: el paquete funciona en cualquier carpeta o subruta.
 * - Un solo trozo (`inlineDynamicImports`) y una sola hoja: `visor.js` y `visor.css`.
 * - Formato IIFE y `<script defer>` clásico: un `type="module"` no corre cuando
 *   el paquete se abre desde el disco (el navegador lo bloquea por origen nulo).
 *
 * El peso comprimido se mide con `scripts/visor-peso.mjs` (tope de 415 kB, enmienda del ADR 0151 del 2026-12-26).
 * - Se minifica con terser en tres pasadas, que deja el JavaScript unos 18 kB comprimidos más liviano que esbuild sin
 *   cambiar lo que hace; conserva los avisos de licencia (`@license`) de las dependencias.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { podarHojaDelVisor } from "./vite.visor.purga";

const aqui = path.dirname(fileURLToPath(import.meta.url));

/** Cambia el `<script type="module" crossorigin>` que escribe Vite por uno clásico con `defer`. */
function scriptClasico(): Plugin {
  return {
    name: "visor-script-clasico",
    apply: "build",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler: (html) => html.replace(/<script type="module" crossorigin src=/g, "<script defer src=").replace(/ crossorigin(?=[ >])/g, ""),
    },
  };
}

/**
 * El visor no trae fuentes web (ninguna hoja declara `@font-face`), así que `html-to-image` nunca incrusta fuentes:
 * `ExportarImagen` ya pasa `skipFonts` cuando el documento no tiene ninguna. Se sustituye su lector de hojas de estilo
 * por uno vacío, que es lo que devolvería.
 */
function sinLectorDeFuentesWeb(): Plugin {
  const VIRTUAL = "\0visor-sin-fuentes-web";
  return {
    name: "visor-sin-lector-de-fuentes-web",
    apply: "build",
    enforce: "pre",
    resolveId: (id, importer) => (/embed-webfonts(\.js)?$/.test(id) && importer?.includes("html-to-image") ? VIRTUAL : null),
    load: (id) => (id === VIRTUAL ? "export async function getWebFontCSS() { return ''; }\nexport async function embedWebFonts() { return undefined; }\n" : null),
  };
}

export default defineConfig({
  root: path.resolve(aqui, "src/visor-tablero"),
  base: "./",
  publicDir: false,
  plugins: [react(), sinLectorDeFuentesWeb(), scriptClasico(), podarHojaDelVisor()],
  build: {
    outDir: path.resolve(aqui, "../api/inst/visor"),
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
    minify: "terser",
    terserOptions: { ecma: 2020, compress: { passes: 3 } },
    target: "es2020",
    rollupOptions: {
      output: {
        format: "iife",
        inlineDynamicImports: true,
        entryFileNames: "visor.js",
        assetFileNames: (asset) => (asset.names?.some((n) => n.endsWith(".css")) ? "visor.css" : "recursos-visor/[name][extname]"),
      },
    },
  },
});
