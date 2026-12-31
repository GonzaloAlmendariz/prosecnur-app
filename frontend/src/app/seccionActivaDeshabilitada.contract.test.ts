import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const CSS = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "nav-states.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Mientras una vista carga, sus secciones quedan sin clic: el gris de deshabilitado caía sobre el relleno de la activa. */
describe("la sección activa deshabilitada", () => {
  it("conserva el color de texto de la activa, después de la regla general de deshabilitado", () => {
    const general = CSS.indexOf('[data-nav-item][data-nav-item][aria-disabled="true"] {');
    const activa = CSS.search(/\[data-nav-item\]\[data-nav-item\]\[data-nav-state="selected"\]:is\(:disabled, \[aria-disabled="true"\]\)\s*\{\s*color: var\(--pulso-nav-selected-fg\)/);
    expect(general).toBeGreaterThan(-1);
    expect(activa).toBeGreaterThan(general);
  });
});
