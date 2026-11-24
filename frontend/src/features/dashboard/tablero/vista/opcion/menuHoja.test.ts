/**
 * La hoja del menú de una opción. La regla global de `button` (app/theme.css) pone un brillo blanco arriba de cada botón;
 * sobre el fondo oscuro del menú se leía como un borde en cada fila, y el prototipo las dibuja sin borde.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = readFileSync(path.join(aqui, "menu.css"), "utf8");
const tema = readFileSync(path.resolve(aqui, "../../../../../app/theme.css"), "utf8");

describe("la hoja del menú de una opción", () => {
  it("la regla global de los botones trae el brillo que el menú tiene que anular", () => {
    expect(tema).toMatch(/\nbutton\s*\{[^}]*box-shadow/);
  });

  it("las filas, las fichas y el botón de volver no llevan ese brillo", () => {
    const regla = hoja.match(/((?:\.tb-menu-[a-z]+,\s*)*\.tb-menu-[a-z]+)\s*\{\s*box-shadow:\s*none;\s*\}/);
    expect(regla, "regla que anula el brillo").not.toBeNull();
    const selectores = (regla?.[1] ?? "").split(",").map((x) => x.trim());
    expect(selectores).toEqual(expect.arrayContaining([".tb-menu-item", ".tb-menu-ficha", ".tb-menu-volver"]));
  });
});
