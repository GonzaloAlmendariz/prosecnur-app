import { describe, expect, it } from "vitest";

import { AUTODESPLAZAMIENTO_DEL_LIENZO, BANDA_DEL_BORDE, VELOCIDAD_MAXIMA, velocidadAlBorde } from "./desplazamientoAlBorde";

// El lienzo a 1440x1000: unos 720 px de alto visible, banda de 108 px.
const caja = { top: 250, bottom: 970, left: 312, right: 1088 };
const banda = (caja.bottom - caja.top) * BANDA_DEL_BORDE;

describe("desplazamiento del lienzo al arrastrar cerca del borde", () => {
  it("el arrastre de un bloque usa la banda y el tope de velocidad propios, no los de dnd-kit (20 % y 2 px por ms)", () => {
    expect(AUTODESPLAZAMIENTO_DEL_LIENZO.threshold.y).toBe(BANDA_DEL_BORDE);
    expect(BANDA_DEL_BORDE).toBeLessThan(0.2);
    const pxPorMs = AUTODESPLAZAMIENTO_DEL_LIENZO.acceleration / AUTODESPLAZAMIENTO_DEL_LIENZO.interval;
    expect(pxPorMs).toBeCloseTo(VELOCIDAD_MAXIMA, 6);
    expect(pxPorMs).toBeLessThan(2);
  });

  it("en medio del lienzo no se desplaza", () => {
    expect(velocidadAlBorde({ x: 700, y: 600 }, caja)).toBe(0);
  });

  it("baja más rápido cuanto más cerca del borde de abajo, sin saltos", () => {
    const comienzo = velocidadAlBorde({ x: 700, y: caja.bottom - banda + 1 }, caja);
    const medio = velocidadAlBorde({ x: 700, y: caja.bottom - banda / 2 }, caja);
    const borde = velocidadAlBorde({ x: 700, y: caja.bottom }, caja);
    expect(comienzo).toBeGreaterThan(0);
    expect(comienzo).toBeLessThan(0.02);
    expect(medio).toBeCloseTo(VELOCIDAD_MAXIMA / 2, 6);
    expect(borde).toBeCloseTo(VELOCIDAD_MAXIMA, 6);
  });

  it("sube cerca del borde de arriba", () => {
    expect(velocidadAlBorde({ x: 700, y: caja.top + banda / 2 }, caja)).toBeCloseTo(-VELOCIDAD_MAXIMA / 2, 6);
  });

  it("bajo el lienzo sigue a tope una banda más; a los lados, nada", () => {
    expect(velocidadAlBorde({ x: 700, y: caja.bottom + banda / 2 }, caja)).toBeCloseTo(VELOCIDAD_MAXIMA, 6);
    expect(velocidadAlBorde({ x: 700, y: caja.bottom + banda * 2 }, caja)).toBe(0);
    expect(velocidadAlBorde({ x: 200, y: caja.bottom - 5 }, caja)).toBe(0);
  });
});
