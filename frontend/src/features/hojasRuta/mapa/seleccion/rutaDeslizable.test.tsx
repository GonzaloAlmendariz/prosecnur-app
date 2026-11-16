import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SelectedBlock } from "../../../../api/hojasRuta";
import { RutaDeslizable } from "./RutaDeslizable";

const r = (id: string, zona: string, viviendas: number) => ({ id_manzana: id, zona, viviendas } as SelectedBlock);
const render = (rs: SelectedBlock[]) => renderToStaticMarkup(<RutaDeslizable titular={<button type="button">titular</button>} reemplazos={rs} onReemplazo={() => {}} />);

describe("fila de ruta deslizable", () => {
  it("sin reemplazos es la titular sola, sin carril ni pastilla", () => {
    const html = render([]);
    expect(html).not.toContain("hr-ruta-carril");
    expect(html).not.toContain("hr-ruta-alternar");
  });

  it("con un reemplazo, la tarjeta dice manzana y zona completas", () => {
    const html = render([r("070101027000400", "02700", 41)]);
    expect(html).toContain("Manzana 0400, zona 027");
    expect(html).toContain(">R1<");
    expect(html).not.toContain("data-varios");
  });

  it("con tres reemplazos, las tarjetas se compactan y la pastilla dice cuántos son", () => {
    const html = render([r("070101027000400", "02700", 41), r("070101030000120", "03000", 88), r("070101031000077", "03100", 12)]);
    expect(html.match(/class="hr-ruta-r"/g)).toHaveLength(3);
    expect(html).toContain("data-varios");
    expect(html).toContain("Mz 0120");
    expect(html).toContain(">3 R<");
    expect(html).toContain('aria-label="Reemplazo 3, manzana 0077, zona 031, 12 viviendas"');
  });
});
