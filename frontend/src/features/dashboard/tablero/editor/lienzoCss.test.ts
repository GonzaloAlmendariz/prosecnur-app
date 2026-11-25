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

describe("apilado del lienzo frente a las barras", () => {
  it("el área del lienzo forma su propio contexto de apilado", () => {
    expect(regla(hoja, ".tablero-lienzo-area {")).toMatch(/isolation:\s*isolate|z-index:\s*0/);
  });

  it("nada se pega con la variable del cuerpo que desplazaba: el marco de tres columnas no la tiene", () => {
    // `--tablero-pega` ya no existe; las pestañas y la barra del lienzo no desplazan y no necesitan pegarse.
    expect(hoja).not.toMatch(/--tablero-pega/);
    expect(pestanas).not.toMatch(/--tablero-pega/);
    expect(hoja).not.toMatch(/position:\s*sticky/);
    expect(pestanas).not.toMatch(/position:\s*sticky/);
  });

  it("las capas de las barras apiladas conservan su z-index alto, que ya no escapa del lienzo", () => {
    expect(bloques).toMatch(/\.tb-tramo-cifra\s*\{[^}]*z-index:\s*60/);
  });
});

describe("la página a escala (E1, E3)", () => {
  it("las filas del lienzo son fijas: no crecen con el contenido", () => {
    const rejilla = regla(hoja, ".tablero-lienzo-rejilla {");
    expect(rejilla).toMatch(/grid-auto-rows:\s*var\(--tb-fila\);/);
    expect(rejilla).not.toMatch(/grid-auto-rows:\s*minmax/);
    // Lo que no cabe queda en su celda.
    expect(regla(hoja, ".tablero-celda-contenido {")).toMatch(/overflow:\s*clip/);
  });

  it("el área es el único dueño del scroll, con el carril reservado para que la escala no salte", () => {
    expect(regla(hoja, ".tablero-lienzo-area {")).toMatch(/scrollbar-gutter:\s*stable/);
    expect(regla(hoja, ".tablero-lienzo-marco .tablero-lienzo-area[data-zoom] {")).toMatch(/overflow:\s*auto/);
  });

  it("el trazo de selección y las asas miden lo mismo en la pantalla a cualquier escala", () => {
    expect(hoja).toMatch(/--tablero-trazo:\s*calc\(2px \/ var\(--tablero-escala, 1\)\)/);
    expect(hoja).toMatch(/--tablero-agarre:\s*calc\(20px \/ var\(--tablero-escala, 1\)\)/);
  });
});
