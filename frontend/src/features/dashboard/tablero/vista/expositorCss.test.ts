/** Vista del expositor: el color claro de los rótulos del panel no puede llegar a los textos de la escena en miniatura. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("la regla de los rótulos del expositor deja fuera la miniatura de la siguiente", () => {
  const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "presentacion.css"), "utf8");
  expect(hoja).toContain(".tb-pres-expositor span:not(.tb-pres-sig-caja *) {");
  expect(hoja).not.toMatch(/\.tb-pres-expositor span\s*\{/);
});
