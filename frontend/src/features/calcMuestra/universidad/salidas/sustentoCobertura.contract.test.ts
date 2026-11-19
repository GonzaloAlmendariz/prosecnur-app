import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

/**
 * M2-4: la lista de capítulos del sustento va en dos columnas, con el título en una línea y en el tamaño de
 * subtítulo del sistema, y las filas del mismo alto.
 */
const css = readFileSync(new URL("./sustentoCobertura.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regla = (selector: string) => css.match(new RegExp(`${selector.replace(/[.[\]]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

describe("lista de capítulos del sustento", () => {
  test("dos columnas, no una columna de 22 caracteres que parte el título", () => {
    const fila = regla(".cmv2-sustento-lista li");
    expect(fila).toMatch(/grid-template-columns:\s*minmax\(0,\s*38fr\)\s*minmax\(0,\s*62fr\)/);
    expect(fila).not.toMatch(/22ch/);
  });

  test("el título va en una línea y en el tamaño de subtítulo", () => {
    expect(regla(".cmv2-sustento-titulo")).toMatch(/font-size:\s*var\(--pulso-type-subtitle-size\)/);
    expect(regla(".cmv2-sustento-nombre")).toMatch(/white-space:\s*nowrap/);
  });

  test("las filas miden lo mismo", () => {
    expect(regla(".cmv2-sustento-lista")).toMatch(/grid-auto-rows:\s*1fr/);
  });
});
