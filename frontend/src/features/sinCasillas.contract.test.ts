import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Gonzalo (25-12-2026): en la app se enciende o se elige con un interruptor, también una fila de una tabla. */
const aqui = path.dirname(fileURLToPath(import.meta.url));
const MODULOS = ["analitica", "carga", "codificacion", "monitoreo"];
const CASILLA = /\s(?:role|type)=(?:"(?:menuitem)?checkbox"|\{[^}]*"(?:menuitem)?checkbox"[^}]*\})/;
/** La casilla dibujada: una clase propia en lugar del interruptor del kit. */
const DIBUJADA = /className="[^"]*pulso-[a-z-]*(?:casilla|checkbox)[ "]/;

function vistas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return vistas(completo);
    return e.name.endsWith(".tsx") && !e.name.includes(".test.") ? [completo] : [];
  });
}

describe("Procesamiento y Monitoreo sin casillas", () => {
  it.each(MODULOS)("%s: ninguna vista dibuja una casilla", (modulo) => {
    const archivos = vistas(path.join(aqui, modulo));
    expect(archivos.length).toBeGreaterThan(20);
    const conCasilla = archivos.filter((f) => {
      const fuente = readFileSync(f, "utf8");
      return CASILLA.test(fuente) || DIBUJADA.test(fuente);
    });
    expect(conCasilla.map((f) => path.relative(aqui, f))).toEqual([]);
  });

  it("reconoce la nativa, la dibujada y la condicional", () => {
    for (const mala of ['<input type="checkbox" />', '<button role="checkbox">', '<li role={varias ? "checkbox" : "radio"}>']) expect(CASILLA.test(mala)).toBe(true);
    expect(DIBUJADA.test('<button className="pulso-ct-casilla" aria-pressed>')).toBe(true);
    expect(CASILLA.test('<button role="switch">')).toBe(false);
  });
});
