// @vitest-environment happy-dom
/**
 * La leyenda en filas parejas mide en píxeles de maqueta: en el lienzo de Diseño la página va con `transform: scale` y
 * el rectángulo de cada opción sale a esa escala, mientras el hueco, el disponible y el tope son de maqueta.
 */
import { describe, expect, it } from "vitest";
import { escalaVista } from "./leyendaPareja";

function caja(maqueta: number, visto: number): HTMLElement {
  const el = document.createElement("ul");
  Object.defineProperty(el, "offsetWidth", { value: maqueta });
  el.getBoundingClientRect = () => ({ width: visto, height: 0, x: 0, y: 0, top: 0, left: 0, right: visto, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  return el;
}

describe("escala con la que se ve la leyenda", () => {
  it("en el lienzo al 50 % divide por la mitad", () => {
    expect(escalaVista(caja(300, 150))).toBeCloseTo(0.5);
  });

  it("sin transformación, el redondeo de offsetWidth no es una escala", () => {
    expect(escalaVista(caja(272, 272.4))).toBe(1);
  });

  it("sin medida, 1", () => {
    expect(escalaVista(caja(0, 0))).toBe(1);
  });
});
