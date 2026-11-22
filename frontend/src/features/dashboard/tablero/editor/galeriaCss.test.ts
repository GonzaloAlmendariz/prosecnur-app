/**
 * La galería de tipos a 1024 recortaba "Cifra destacada" en su tarjeta (QA de
 * E3). El nombre tiene que partir línea y la tarjeta ceder su ancho mínimo.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "galeria.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function regla(inicio: string): string {
  const i = hoja.indexOf(inicio);
  if (i < 0) throw new Error(`sin regla ${inicio}`);
  return hoja.slice(i, hoja.indexOf("}", i));
}

describe("nombre del tipo en la galería", () => {
  it("parte línea solo entre palabras, nunca dentro de una (QA E3)", () => {
    const r = regla(".tablero-galeria-pie .pulso-tarjeta-accionable__principal,");
    expect(r).toMatch(/white-space:\s*normal/);
    expect(r).toMatch(/overflow-wrap:\s*normal/);
    expect(r).not.toMatch(/overflow-wrap:\s*anywhere|word-break:\s*break-all/);
    expect(r).toMatch(/min-width:\s*0/);
    expect(regla(".tablero-galeria-pie {")).toMatch(/min-width:\s*0/);
  });
});
