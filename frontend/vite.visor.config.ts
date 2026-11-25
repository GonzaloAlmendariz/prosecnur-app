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
 * El peso comprimido se mide con `scripts/visor-peso.mjs` (tope de 360 kB, enmienda del 2026-11-25 del ADR 0151).
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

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

export default defineConfig({
  root: path.resolve(aqui, "src/visor-tablero"),
  base: "./",
  publicDir: false,
  plugins: [react(), scriptClasico()],
  build: {
    outDir: path.resolve(aqui, "../api/inst/visor"),
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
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
