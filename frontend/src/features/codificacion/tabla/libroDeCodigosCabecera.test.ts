// H6 (X4 de la segunda pasada de Procesamiento): a 1024 px la columna del libro mide unos 228 px y "Libro de códigos"
// se partía en dos renglones. La regla mira el ancho de la columna (container query), no el de la ventana, y retira
// la tesela, que es adorno, en vez de achicar la letra del título. Lectura textual: happy-dom no resuelve container
// queries.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const hoja = readFileSync(fileURLToPath(new URL("./tablaCodificar.css", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function bloqueDe(consulta: RegExp): string {
  const inicio = hoja.search(consulta);
  if (inicio < 0) return "";
  let profundidad = 0;
  for (let i = hoja.indexOf("{", inicio); i < hoja.length; i += 1) {
    if (hoja[i] === "{") profundidad += 1;
    if (hoja[i] === "}" && --profundidad === 0) return hoja.slice(inicio, i + 1);
  }
  return "";
}

describe("cabecera del libro de códigos en una columna angosta (H6)", () => {
  const angosta = bloqueDe(/@container pulso-cc-codigos \(max-width: 18rem\)/);

  test("la columna angosta del libro retira la tesela y baja el aire de la cabecera", () => {
    expect(angosta).toMatch(/\.pulso-panel-de-mesa--codigos:has\(\.pulso-ct-libro\) \.pulso-panel-de-mesa-tesela \{\s*display: none;/);
    expect(angosta).toMatch(/\.pulso-panel-de-mesa--codigos:has\(\.pulso-ct-libro\) > \.pulso-panel-header \{\s*padding-inline: var\(--pulso-space-4\);/);
  });

  test("no se resuelve achicando ni recortando el título", () => {
    expect(angosta).not.toMatch(/font-size|white-space|text-overflow|line-clamp/);
  });
});
