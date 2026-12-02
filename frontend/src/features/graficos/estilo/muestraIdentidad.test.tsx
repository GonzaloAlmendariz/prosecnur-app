// ID8 (2026-10-15) y revamp del formato (fase 1). Mata: una muestra del Word que no aplica el paso de letra, que baja una
// letra de 8 pt o que no pinta los logos de la portada; y la vuelta de la portada o la lámina del PPT a esta muestra,
// que ahora dibujan la tarjeta y las piezas del formato.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MuestraIdentidad, ptConPaso } from "./MuestraIdentidad";

const datos = (paso: number) => ({
  titulo: "Acreditación", desplazamientoPt: paso, colores: ["#F4B183", "#FFD965", "#ADD493"], respuestas: ["Nada útil", "Útil", "Muy útil"],
  logos: { izquierda: { src: null, nombre: "PUCP" }, derecha: { src: "/logos-estandar/pulso.png", nombre: "PULSO PUCP" } },
});

describe("muestra del Word", () => {
  it("la portada del Word lleva los logos y el gráfico los colores de la paleta", () => {
    const html = renderToStaticMarkup(createElement(MuestraIdentidad, { datos: datos(0) }));
    expect(html).toContain(">PUCP<");
    expect(html).toContain('src="/logos-estandar/pulso.png"');
    expect(html).toContain("--glifo-c1:#F4B183");
  });

  it("el paso de letra llega a la página del Word, sin bajar de 8 pt", () => {
    expect(renderToStaticMarkup(createElement(MuestraIdentidad, { datos: datos(2) }))).toContain('data-letra-pt="12.5"');
    expect(ptConPaso(6, 0)).toBe(8);
  });

  it("no dibuja la portada ni la lámina del PPT", () => {
    const html = renderToStaticMarkup(createElement(MuestraIdentidad, { datos: datos(0) }));
    expect(html).not.toContain("pulso-f6-muestra-ppt-portada");
    expect(html).not.toContain("pulso-f6-muestra-lamina");
  });
});
