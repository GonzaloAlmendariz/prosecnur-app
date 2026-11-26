/**
 * La leyenda de una dona de 4 columnas no se corta (prueba con un estudio real, D12): al lado del dibujo le quedaban
 * unos 50 px y "En Lima Metropolitana y Callao" se leía "En Lima…". Hasta 460 px de cuerpo la leyenda va debajo, a
 * todo el ancho. happy-dom no calcula geometría: aquí se fija el corte y la captura lo mide.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = readFileSync(path.join(aqui, "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("la dona en un bloque angosto", () => {
  it("apila el dibujo y la leyenda hasta 460 px y solo los pone lado a lado desde 461", () => {
    expect(hoja).toMatch(/@container tbcuerpo \(max-width: 460px\) \{\s*\.tb-dona \{ grid-template-columns: minmax\(0, 1fr\);/);
    expect(hoja).toMatch(/@container tbcuerpo \(min-width: 461px\) \{\s*:where\(\.tb-celda, \.tablero-celda-contenido\) \.tb-dona \{ grid-template-columns: minmax\(96px, 440px\) fit-content\(440px\); \}/);
    expect(hoja).not.toMatch(/@container tbcuerpo \((?:max-width: 340px|min-width: 341px)\) \{\s*(?::where\([^)]*\) )?\.tb-dona/);
  });
});
