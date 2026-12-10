// Build estático del laboratorio de liquid glass, para abrirlo sin backend:
// pnpm -C frontend exec vite build --config lab/vite.lab.config.ts
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const raiz = path.resolve(__dirname, "..");

export default defineConfig({
  root: raiz,
  base: "./",
  plugins: [react()],
  resolve: { alias: [{ find: /^lucide-react$/, replacement: path.resolve(raiz, "src/vendor/lucide-react.ts") }] },
  build: {
    outDir: path.resolve(raiz, "output/liquid-glass-lab"),
    emptyOutDir: true,
    rollupOptions: { input: path.resolve(raiz, "liquid-glass-lab.html") },
  },
});
