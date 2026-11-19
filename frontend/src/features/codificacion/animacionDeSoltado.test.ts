import { describe, expect, it } from "vitest";
import { animacionDeSoltado } from "./animacionDeSoltado";

describe("animacionDeSoltado", () => {
  it("con movimiento reducido no anima", () => {
    expect(animacionDeSoltado(true)).toBeNull();
  });
  it("sin movimiento reducido dura 160 ms con la curva de salida del kit", () => {
    const a = animacionDeSoltado(false);
    if (a === null || typeof a === "function") throw new Error("se esperaba una animación con opciones");
    expect(a.duration).toBe(160);
    expect(a.easing).toBe("cubic-bezier(0.23, 1, 0.32, 1)");
  });
});
