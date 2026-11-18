import { describe, expect, it } from "vitest";
import { altoDeFilasEnteras } from "./altoDeFilasEnteras";

describe("alto de filas enteras", () => {
  it("suma las tarjetas que caben con su separación", () => {
    expect(altoDeFilasEnteras([100, 100, 100], 8, 220)).toBe(208);
    expect(altoDeFilasEnteras([100, 100, 100], 8, 320)).toBe(316);
  });

  it("deja una tarjeta aunque sola pase del tope", () => {
    expect(altoDeFilasEnteras([182, 182], 8, 150)).toBe(182);
  });

  it("no corta una tarjeta a la mitad", () => {
    expect(altoDeFilasEnteras([182, 182], 8, 300)).toBe(182);
  });

  it("sin tarjetas devuelve el tope", () => {
    expect(altoDeFilasEnteras([], 8, 300)).toBe(300);
  });
});
