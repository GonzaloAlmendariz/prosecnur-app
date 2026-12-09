import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { AsaDeArrastre } from "./AsaDeArrastre";

/** C6 de la auditoría: una asa del kit con zona de clic de 24 px como mínimo en las dos medidas. */
describe("AsaDeArrastre", () => {
  test("es un botón con nombre, sin texto visible y con la clase del kit", () => {
    const html = renderToStaticMarkup(<AsaDeArrastre aria-label="Mover la pregunta P3" className="x" />);
    expect(html).toMatch(/^<button type="button" class="pulso-asa x" aria-label="Mover la pregunta P3">/);
    expect(html).toContain('aria-hidden="true"');
  });

  test("la hoja fija 24 de ancho y 28 de alto como mínimo", () => {
    const css = fs.readFileSync(fileURLToPath(new URL("./kit-asa.css", import.meta.url)), "utf8");
    const regla = css.slice(css.indexOf(".pulso-asa {"), css.indexOf("}", css.indexOf(".pulso-asa {")));
    expect(regla).toMatch(/min-inline-size: 24px;/);
    expect(regla).toMatch(/min-block-size: 28px;/);
    expect(regla).toMatch(/touch-action: none;/);
  });
});
