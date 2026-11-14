// Segunda pasada, X5 (H10): los botones de la pestaña Cálculo del inspector no
// llevan puntos suspensivos ("Regla del estudio", "Ajustar por bloque").
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = dirname(fileURLToPath(import.meta.url));
const ARCHIVOS = [
  resolve(aqui, "TwoBoxGrafico.tsx"),
  resolve(aqui, "../diferencias/DiferenciasInspector.tsx"),
  resolve(aqui, "../diferencias/TarjetasDiferencias.tsx"),
];

/** El texto de cada `PulsoButton`, sin las expresiones `{...}`. */
function textosDeBotones(fuente: string): string[] {
  const textos: string[] = [];
  for (const m of fuente.matchAll(/<PulsoButton\b[^>]*>([\s\S]*?)<\/PulsoButton>/g)) {
    textos.push(m[1].replace(/\{[^}]*\}/g, "").replace(/<[^>]*>/g, "").trim());
  }
  return textos;
}

describe("rótulos de Cálculo sin puntos suspensivos", () => {
  for (const archivo of ARCHIVOS) {
    it(archivo.split("/").slice(-2).join("/"), () => {
      const textos = textosDeBotones(readFileSync(archivo, "utf8"));
      expect(textos.length).toBeGreaterThan(0);
      expect(textos.filter((t) => /…|\.\.\./.test(t))).toEqual([]);
    });
  }
});
