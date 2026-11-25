/** Las flechas sobre el gráfico en foco recorren sus marcas en el orden de lectura, con vuelta (prototipo, `Acciones.tecla`). */
import { describe, expect, it } from "vitest";
import { marcaVecina } from "./useTecladoDeSala";

const marcas = ["a", "b", "c"] as unknown as Element[];

describe("marca vecina", () => {
  it("desde el gráfico, la primera hacia adelante y la última hacia atrás", () => {
    expect(marcaVecina(marcas, null, 1)).toBe(0);
    expect(marcaVecina(marcas, null, -1)).toBe(2);
  });
  it("desde una marca, la siguiente o la anterior, con vuelta", () => {
    expect(marcaVecina(marcas, marcas[1], 1)).toBe(2);
    expect(marcaVecina(marcas, marcas[2], 1)).toBe(0);
    expect(marcaVecina(marcas, marcas[0], -1)).toBe(2);
  });
  it("sin marcas, ninguna", () => {
    expect(marcaVecina([], null, 1)).toBe(-1);
  });
});
