import { describe, expect, it } from "vitest";
import { bordeLibreAbajo, MARGEN_INFERIOR } from "./zonaLibre";

describe("borde libre del mapa bajo los controles flotantes (Z9)", () => {
  it("con el cajón abierto, los nombres no bajan a la altura de la escala y el zoom", () => {
    // 1366: lienzo de 596 px, cajón al 46 %; escala y zoom suben a 46 % + 20 px y miden 26 px.
    const alto = 596;
    const topePie = alto - (alto * 0.46 + 20) - 26;
    expect(bordeLibreAbajo(alto, [topePie, topePie + 2])).toBeLessThanOrEqual(topePie - 8);
  });
  it("sin controles medidos, el margen de siempre", () => {
    expect(bordeLibreAbajo(600, [null, undefined])).toBe(600 - MARGEN_INFERIOR);
    // Un control oculto (offsetTop 0) no cuenta.
    expect(bordeLibreAbajo(600, [0])).toBe(600 - MARGEN_INFERIOR);
  });
});
