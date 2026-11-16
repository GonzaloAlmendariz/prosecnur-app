import { describe, expect, it } from "vitest";
import { dentroDeAnillos } from "./geometria";

describe("recorte al contorno del distrito", () => {
  const cuadrado = [0, 0, 10, 0, 10, 10, 0, 10];
  const hueco = [4, 4, 6, 4, 6, 6, 4, 6];

  it("dentro y fuera de un anillo", () => {
    expect(dentroDeAnillos(5, 5, [cuadrado])).toBe(true);
    expect(dentroDeAnillos(15, 5, [cuadrado])).toBe(false);
    expect(dentroDeAnillos(5, -1, [cuadrado])).toBe(false);
  });

  it("un hueco no cuenta como dentro (par e impar)", () => {
    expect(dentroDeAnillos(5, 5, [cuadrado, hueco])).toBe(false);
    expect(dentroDeAnillos(2, 2, [cuadrado, hueco])).toBe(true);
  });

  it("sin anillos, fuera", () => {
    expect(dentroDeAnillos(0, 0, [])).toBe(false);
  });
});
