// W8 (QA en ACNURCG, 16/11): a 1024x600 la tabla de UMP afectadas medía 641 px en un marco de 572 ("Con celda
// pendiente" y "Completa con subsa…" cortadas) y la columna izquierda y la tabla desplazaban cada una por su lado.
// La tabla no desplaza en ningún eje: con el marco angosto (por el contenedor, no por la ventana) la cuota pasa a un
// punto de color con su forma corta, y la pestaña entera desplaza con el área de trabajo.
//
// Lectura textual: happy-dom no maqueta tablas ni resuelve `@container`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(aqui, "anulaciones.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = fs.readFileSync(path.join(aqui, "AnulacionesTab.tsx"), "utf8");

function regla(selector: string): string {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...css.matchAll(new RegExp(`(?:^|\\n)${escapado}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]).join("\n");
}

describe("Control › Anulaciones con un solo dueño de scroll (W8)", () => {
  it("ni la columna izquierda ni el marco de la tabla desplazan por su lado", () => {
    expect(regla(".mon-anu-izquierda")).not.toMatch(/overflow/);
    expect(regla(".mon-anu-tabla-marco")).toMatch(/overflow:\s*visible;/);
    expect(css).not.toMatch(/\.mon-anu-tabla-marco[^{]*\{[^}]*overflow(-[xy])?:\s*(auto|scroll)/);
    expect(tsx).not.toMatch(/con desplazamiento/);
  });

  it("la pestaña mide lo que trae y sus columnas no se estiran entre sí", () => {
    const pestana = regla(".mon-anu");
    expect(pestana).not.toMatch(/height:\s*100%/);
    expect(pestana).toMatch(/height:\s*auto;/);
    expect(pestana).toMatch(/align-items:\s*start;/);
  });

  it("con el marco angosto la cuota es punto y forma corta, por el contenedor", () => {
    expect(regla(".mon-anu-tabla-marco")).toMatch(/container:\s*mon-anu-tabla \/ inline-size;/);
    expect(css).toMatch(/@container mon-anu-tabla \(max-width: \d+px\)\s*\{[^@]*\.mon-anu-cuota > :not\(\.mon-anu-cuota-corta\)\s*\{\s*display:\s*none;[^@]*\.mon-anu-cuota-corta\s*\{\s*display:\s*inline-flex;/);
    expect(regla(".mon-anu-cuota-corta")).toMatch(/display:\s*none;/);
    expect(tsx).toMatch(/className="mon-anu-cuota-corta" data-tono=\{item\.tono\} title=\{item\.estadoActual\}/);
    expect(tsx).toMatch(/\{item\.estadoCorto\}/);
  });
});
