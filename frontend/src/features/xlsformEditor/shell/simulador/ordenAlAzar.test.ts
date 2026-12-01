import { describe, expect, it } from "vitest";
import { opcionesEnOrden } from "./ordenAlAzar";

const op = ["1", "2", "3", "4", "5", "6", "7", "8"];

describe("orden al azar en Probar (mejora 3, 2026-12-01)", () => {
  it("sin randomize, el orden de la lista", () => {
    expect(opcionesEnOrden(op, "", {}, 123, 4)).toEqual(op);
  });
  it("con randomize, otro orden con las mismas opciones, estable para la misma semilla", () => {
    const a = opcionesEnOrden(op, "randomize=true", {}, 123, 4);
    expect(a).not.toEqual(op);
    expect([...a].sort()).toEqual(op);
    expect(opcionesEnOrden(op, "randomize=true", {}, 123, 4)).toEqual(a);
  });
  it("con seed=${x}, el orden sale del valor de x", () => {
    const a = opcionesEnOrden(op, "randomize=true seed=${s}", { s: 42 }, 1, 4);
    expect(opcionesEnOrden(op, "randomize=true seed=${s}", { s: 42 }, 999, 9)).toEqual(a);
  });
});
