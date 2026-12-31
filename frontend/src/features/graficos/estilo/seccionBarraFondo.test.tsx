import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EstiloCliente } from "../../../api/graficosEstilo";
import { conFormatoInforme, formatoInformeModificado, leerFormatoInforme, sinFormatoInforme } from "./modeloFormatoInforme";
import { SeccionBarraFondo } from "./SeccionBarraFondo";
import { SeccionFormatoInforme } from "./SeccionFormatoInforme";

describe("Barras de los gráficos del informe", () => {
  it("ofrece el lugar del porcentaje y el inicio de los gráficos", () => {
    const html = renderToStaticMarkup(<SeccionBarraFondo estilo={{}} onCambiar={() => {}} />);
    expect(html).toContain("Dentro de la barra");
    expect(html).toContain("Inicio de los gráficos (cm)");
    expect(html).toContain('placeholder="9.1 o 13.2"');
  });
  it("guarda el inicio, también si el motor lo devuelve como número, y restablecer la portada lo conserva", () => {
    expect(leerFormatoInforme({ formato_informe: { inicio_grafico: 12 } } as never).inicio_grafico).toBe("12");
    const e = conFormatoInforme({}, "inicio_grafico", "12");
    expect(formatoInformeModificado(e)).toBe(false);
    expect(sinFormatoInforme(e).formato_informe).toEqual({ inicio_grafico: "12" });
  });
  it("el capítulo junto al número va apagado", () => {
    const html = (e: EstiloCliente) => renderToStaticMarkup(<SeccionFormatoInforme estilo={e} onCambiar={() => {}} />);
    expect(html({})).toMatch(/id="f6-fi-capitulo-pie"[^>]*aria-checked="false"|aria-checked="false"[^>]*id="f6-fi-capitulo-pie"/);
    expect(html({ formato_informe: { capitulo_pie: "si" } })).toMatch(/id="f6-fi-capitulo-pie"[^>]*aria-checked="true"|aria-checked="true"[^>]*id="f6-fi-capitulo-pie"/);
  });
});
