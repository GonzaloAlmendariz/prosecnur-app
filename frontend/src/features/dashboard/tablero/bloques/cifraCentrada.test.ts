/**
 * Una cifra sola en una celda alta o ancha dejaba aire (exhibición, 2026-11-24) y se resolvió centrándola. El manual de
 * estética del tablero (2026-11-26, sección 6 y ajuste 8) la cambia a propósito: la cifra va alineada a la izquierda, en
 * el eje del título del bloque, con el rótulo en gris encima y la unidad más chica al lado. El aire lo sigue ocupando la
 * cifra, que crece con la celda.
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

it("la cifra destacada va alineada a la izquierda, con el rótulo encima (manual de estética, ajuste 8)", () => {
  const cifra = deRaiz(':where(.tb-celda, .tablero-celda-contenido) .tb-bloque[data-tipo="cifra"] .tb-cifra').join(" ");
  expect(cifra).toMatch(/align-items:\s*flex-start/);
  expect(cifra).toMatch(/text-align:\s*left/);
  expect(cifra).not.toMatch(/center/);
  expect(deRaiz(':where(.tb-celda, .tablero-celda-contenido) .tb-bloque[data-tipo="cifra"] .tb-cifra-linea').join(" ")).toMatch(/justify-content:\s*flex-start/);
  expect(deRaiz(':where(.tb-celda, .tablero-celda-contenido) .tb-bloque[data-tipo="cifra"] .tb-cifra-rot').join(" ")).toMatch(/order:\s*-1/);
  // La unidad va más chica que la cifra, al lado.
  expect(deRaiz(".tb-cifra-unidad").join(" ")).toMatch(/font-size:\s*0\.4\d*em/);
});
