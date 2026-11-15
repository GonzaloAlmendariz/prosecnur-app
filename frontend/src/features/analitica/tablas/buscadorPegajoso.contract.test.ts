// X10 (4): al llevar a la vista la pregunta elegida, el buscador de Preguntas
// sigue arriba del cuerpo y la fila elegida no queda debajo de él.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tablas.css"), "utf8");

function regla(selector: string): string {
  const inicio = css.indexOf(`${selector} {`);
  expect(inicio, `falta la regla ${selector}`).toBeGreaterThanOrEqual(0);
  return css.slice(inicio, css.indexOf("}", inicio));
}

describe("buscador de Preguntas pegajoso", () => {
  it("se queda arriba del cuerpo con fondo opaco", () => {
    const r = regla(".tablas-buscador");
    expect(r).toMatch(/position:\s*sticky/);
    expect(r).toMatch(/inset-block-start:\s*0/);
    expect(r).toMatch(/background:\s*var\(--pulso-surface\)/);
  });

  it("el cuerpo reserva el alto del buscador al llevar una fila a la vista", () => {
    expect(regla(".tablas-panel--preguntas .tablas-panel-cuerpo")).toMatch(/scroll-padding-block-start:/);
  });
});
