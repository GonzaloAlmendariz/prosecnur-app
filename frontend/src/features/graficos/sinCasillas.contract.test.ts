import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Gonzalo (25-12-2026): en la app se enciende o se elige con un interruptor, nunca con una casilla, ni nativa ni dibujada. */
const aqui = path.dirname(fileURLToPath(import.meta.url));
const CASILLA = /\s(?:role|type)=(?:"(?:menuitem)?checkbox"|\{[^}]*"(?:menuitem)?checkbox"[^}]*\})/;

function vistas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return vistas(completo);
    return e.name.endsWith(".tsx") && !e.name.includes(".test.") ? [completo] : [];
  });
}

describe("Gráficos sin casillas", () => {
  it("ninguna vista dibuja una casilla: usa PulsoSwitch o InterruptorDeFila", () => {
    const archivos = vistas(aqui);
    expect(archivos.length).toBeGreaterThan(100);
    expect(archivos.filter((f) => CASILLA.test(readFileSync(f, "utf8"))).map((f) => path.relative(aqui, f))).toEqual([]);
  });

  it("reconoce la nativa, la dibujada y la condicional", () => {
    for (const mala of ['<input type="checkbox" />', '<button role="checkbox">', '<li role={varias ? "checkbox" : "radio"}>']) expect(CASILLA.test(mala)).toBe(true);
    expect(CASILLA.test('<button role="switch">')).toBe(false);
  });
});
