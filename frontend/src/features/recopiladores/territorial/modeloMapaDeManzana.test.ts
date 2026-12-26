import { describe, expect, it } from "vitest";

import { encuadreDeManzana, trazoDeAnillos } from "./modeloMapaDeManzana";

const cuadro = (id: string, x: number, y: number, lado = 40) => ({ id, anillos: [[x, y, x + lado, y, x + lado, y + lado, x, y + lado, x, y]] });

describe("mapa de una manzana", () => {
  it("la manzana va al centro y solo entran las vecinas que caen en el encuadre", () => {
    const e = encuadreDeManzana([cuadro("a", 0, 0), cuadro("b", 60, 0), cuadro("lejos", 5000, 0)], "a");
    expect(e).toMatchObject({ x: -140, y: -60, ancho: 320, alto: 160 });
    expect(e?.vecinas.map((m) => m.id)).toEqual(["b"]);
    expect(encuadreDeManzana([cuadro("a", 0, 0)], "otra")).toBeNull();
  });
  it("los anillos salen como trazo cerrado", () => {
    expect(trazoDeAnillos([[0, 0, 10, 0, 10, 10]])).toBe("M0 0L10 0L10 10Z");
  });
});
