/**
 * Con el lienzo desplazado, las cifras de las barras apiladas de un bloque de más arriba se veían entre las
 * pestañas de página y la barra del bloque seleccionado: sus capas (z-index 60) competían con las barras pegadas
 * (z-index 5 y 6) en el mismo contexto de apilado. El área del lienzo es su propio contexto.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const quitarComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = quitarComentarios(readFileSync(path.join(aqui, "lienzo.css"), "utf8"));
const pestanas = quitarComentarios(readFileSync(path.join(aqui, "pestanas.css"), "utf8"));
const bloques = quitarComentarios(readFileSync(path.join(aqui, "..", "bloques", "bloques.css"), "utf8"));

function regla(texto: string, inicio: string): string {
  const i = texto.indexOf(inicio);
  if (i < 0) throw new Error(`sin regla ${inicio}`);
  return texto.slice(i, texto.indexOf("}", i));
}

describe("apilado del lienzo frente a las barras pegadas", () => {
  it("el área del lienzo forma su propio contexto de apilado", () => {
    expect(regla(hoja, ".tablero-lienzo-area {")).toMatch(/isolation:\s*isolate|z-index:\s*0/);
  });

  it("las pestañas de página y la barra del lienzo siguen pegadas con z-index propio", () => {
    expect(regla(pestanas, '.tablero-diseno[data-vista="edicion"] .tablero-paginas {')).toMatch(/position:\s*sticky[\s\S]*z-index:\s*6/);
    expect(regla(hoja, ".tablero-barra-lienzo {")).toMatch(/position:\s*sticky[\s\S]*z-index:\s*5/);
  });

  it("las capas de las barras apiladas conservan su z-index alto, que ya no escapa del lienzo", () => {
    expect(bloques).toMatch(/\.tb-tramo-cifra\s*\{[^}]*z-index:\s*60/);
  });
});
