import { describe, expect, it } from "vitest";
import { escalaRango, posicionEnRango } from "./Controles";

describe("hallazgo 35: la barra de rango se lee como sus dos números", () => {
  it("entre 1 y 20 deja las manijas cerca de los extremos", () => {
    const e = escalaRango(1, 20);
    expect(posicionEnRango(1, e)).toBeLessThan(10);
    expect(posicionEnRango(20, e)).toBeGreaterThan(80);
  });

  it("un intervalo que cruza el cero queda centrado en él", () => {
    const e = escalaRango(-90, 90);
    expect(posicionEnRango(0, e)).toBe(50);
  });

  it("nada sale de la pista y un mínimo no negativo no baja de 0", () => {
    const e = escalaRango(0, 110);
    expect(e.min).toBe(0);
    expect(posicionEnRango(110, e)).toBeLessThan(100);
    expect(escalaRango(5, 5).max).toBeGreaterThan(5);
  });
});
