/**
 * Si el gráfico comparado de la sala ofrece el reparto: puntos sí; lista solo con pocos grupos de nombre corto; las
 * formas con las cifras en sus celdas, no; sin comparación, no hay tabla al lado.
 */
import { describe, expect, it } from "vitest";

import type { OfertaDeForma } from "./modeloDeForma";
import { motivoDelReparto } from "./repartoDeLaSala";

const oferta = (dibujada: OfertaDeForma["dibujada"], nombres: string[] = ["Hombre", "Mujer"]): Pick<OfertaDeForma, "dibujada" | "contexto" | "grupos" | "vistos"> => ({
  dibujada,
  contexto: { tipo: "barras", g: nombres.length, k: 3, w: 800, h: 400 },
  grupos: nombres.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta, base: 50 })),
  vistos: nombres.map((_, i) => String(i + 1)),
});

describe("el reparto en la sala", () => {
  it("lo ofrecen los puntos y la lista corta; no la lista con nombres largos ni las celdas", () => {
    expect(motivoDelReparto(oferta("puntos"))).toBeNull();
    expect(motivoDelReparto(oferta("lista"))).toBeNull();
    expect(motivoDelReparto(oferta("lista", ["Educación superior universitaria completa", "Otra"]))).toBe("Los nombres de los grupos ocupan ese ancho.");
    expect(motivoDelReparto(oferta("calor"))).toBe("Las cifras ya están en sus celdas.");
    expect(motivoDelReparto(null)).toBe("Sin comparación no hay tabla al lado.");
  });
});
