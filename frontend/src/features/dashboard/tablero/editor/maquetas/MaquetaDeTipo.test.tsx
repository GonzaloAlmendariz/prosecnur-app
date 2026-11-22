import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TIPOS_BLOQUE } from "../../modelo/tipos";
import { MaquetaDeTipo, tieneMaqueta } from "./MaquetaDeTipo";

describe("maquetas de los tipos de bloque", () => {
  it("cada tipo del catálogo tiene su maqueta dibujada", () => {
    const sin = TIPOS_BLOQUE.filter((t) => !tieneMaqueta(t));
    expect(sin, "un tipo nuevo entra con su maqueta").toEqual([]);
  });

  it("dos tipos distintos no comparten dibujo", () => {
    const dibujos = new Map<string, string>();
    for (const tipo of TIPOS_BLOQUE) {
      const svg = renderToStaticMarkup(<MaquetaDeTipo tipo={tipo} />).replace(/data-tipo="[^"]+"/, "");
      expect(dibujos.get(svg), `${tipo} repite el dibujo de ${dibujos.get(svg)}`).toBeUndefined();
      dibujos.set(svg, tipo);
    }
  });

  it("es un dibujo vectorial decorativo: sin colores propios, sin letra menuda y sin el bloque real", () => {
    for (const tipo of TIPOS_BLOQUE) {
      const html = renderToStaticMarkup(<MaquetaDeTipo tipo={tipo} />);
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain("<svg");
      expect(html, `${tipo}: los colores salen de variables`).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
      expect(html, `${tipo}: no monta un bloque`).not.toContain("tb-bloque");
      // Sobre un lienzo de 96 por 60 dibujado a 60 px, una letra de menos de 15 unidades no se lee.
      for (const m of html.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)) expect(Number(m[1]), `${tipo}: letra legible`).toBeGreaterThanOrEqual(15);
    }
  });

  it("declara su estado para que la hoja cambie la paleta: disponible de partida, apagada sin color", () => {
    expect(renderToStaticMarkup(<MaquetaDeTipo tipo="barras" />)).toContain('data-estado="disponible"');
    expect(renderToStaticMarkup(<MaquetaDeTipo tipo="barras" estado="apagada" />)).toContain('data-estado="apagada"');
    expect(renderToStaticMarkup(<MaquetaDeTipo tipo="barras" estado="elegida" />)).toContain('data-estado="elegida"');
  });
});
