/**
 * Una cifra sola en una celda alta o ancha dejaba aire (exhibición, 2026-11-24): a menos de 640 px de cuerpo iba
 * arrinconada a la izquierda. La cifra, su barra de avance y su rótulo componen centrados en la celda en cualquier
 * ancho, con la cifra a escala de la celda (fila de "Cifras clave" del prototipo).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Reglas de primer nivel (fuera de `@container` y `@media`) cuyo selector es exactamente `selector`. */
function deRaiz(selector: string): string[] {
  const out: string[] = [];
  let nivel = 0;
  let inicio = 0;
  for (let i = 0; i < hoja.length; i++) {
    if (hoja[i] === "{") {
      if (nivel === 0 && hoja.slice(inicio, i).trim() === selector) {
        const fin = hoja.indexOf("}", i);
        out.push(hoja.slice(i + 1, fin));
      }
      nivel++;
    } else if (hoja[i] === "}") {
      nivel--;
      if (nivel === 0) inicio = i + 1;
    } else if (hoja[i] === ";" && nivel === 0) inicio = i + 1;
  }
  return out;
}

it("la cifra destacada va centrada en su celda en cualquier ancho, con barra y rótulo", () => {
  const cifra = deRaiz(':where(.tb-celda, .tablero-celda-contenido) .tb-bloque[data-tipo="cifra"] .tb-cifra').join(" ");
  expect(cifra).toMatch(/align-self:\s*center/);
  expect(cifra).toMatch(/align-items:\s*center/);
  expect(cifra).toMatch(/text-align:\s*center/);
  expect(deRaiz(':where(.tb-celda, .tablero-celda-contenido) .tb-bloque[data-tipo="cifra"] .tb-cifra-linea').join(" ")).toMatch(/justify-content:\s*center/);
});
