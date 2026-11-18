import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PulsoTextarea } from "./PulsoTextarea";

const noop = () => {};

describe("PulsoTextarea", () => {
  it("es un textarea con las clases del campo del kit y dos líneas por defecto", () => {
    const html = renderToStaticMarkup(<PulsoTextarea value="x" onChange={noop} aria-label="Operadores" />);
    expect(html).toContain("<textarea");
    expect(html).toContain('class="pulso-input pulso-textarea"');
    expect(html).toContain('rows="2"');
    expect(html).toContain("--pulso-textarea-lineas:2");
    expect(html).toContain("--pulso-textarea-tope:6");
    expect(html).toContain('aria-label="Operadores"');
  });

  it("sm, inválido y con su rango de líneas", () => {
    const html = renderToStaticMarkup(
      <PulsoTextarea size="sm" invalid lineas={3} lineasMaximas={4} value="" onChange={noop} aria-label="Nota" />,
    );
    expect(html).toContain("pulso-input pulso-textarea pulso-input--sm");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('rows="3"');
    expect(html).toContain("--pulso-textarea-tope:4");
  });

  it("el tope nunca queda por debajo de las líneas visibles", () => {
    const html = renderToStaticMarkup(<PulsoTextarea lineas={5} lineasMaximas={2} defaultValue="" aria-label="Nota" />);
    expect(html).toContain("--pulso-textarea-lineas:5");
    expect(html).toContain("--pulso-textarea-tope:5");
  });

  it("crece con su contenido entre el mínimo y el tope, sin tirador y con el anillo del campo", () => {
    const css = fs.readFileSync(path.join(__dirname, "kit-inputs.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const regla = css.match(/\.pulso-input\.pulso-textarea \{([^}]*)\}/)?.[1] ?? "";
    expect(regla).toContain("field-sizing: content;");
    expect(regla).toContain("resize: none;");
    expect(regla).toMatch(/min-height: calc\(var\(--pulso-textarea-lineas, 2\) \* 1lh \+ var\(--pulso-textarea-marco\)\)/);
    expect(regla).toMatch(/max-height: calc\(var\(--pulso-textarea-tope, 6\) \* 1lh \+ var\(--pulso-textarea-marco\)\)/);
    expect(regla).not.toContain("outline");
    // Una línea del tamaño chico mide lo que un PulsoInput sm: 18 px de línea más 10 de marco.
    expect(css).toMatch(/\.pulso-input\.pulso-textarea\.pulso-input--sm \{\s*--pulso-textarea-marco: 10px;/);
  });
});
