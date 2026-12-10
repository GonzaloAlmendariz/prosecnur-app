import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  // Un solo archivo JS: el visor de artifacts no resuelve los import() diferidos, y sin ellos
  // los controles que dibujan en su propio canvas (Switch) no aparecían.
  build: { rollupOptions: { output: { inlineDynamicImports: true } } },
})
