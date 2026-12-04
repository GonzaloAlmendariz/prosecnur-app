import { describe, expect, it } from "vitest";
import { avisoEscala, escribirEscala, leerEscala } from "./modeloEscala";

describe("escala numérica en la ficha", () => {
  it("sin parámetros, la escala es la de la plataforma: de 1 a 10", () => {
    expect(leerEscala("")).toEqual({ start: 1, end: 10, step: 1 });
  });

  it("lee inicio, fin y paso con espacios o punto y coma", () => {
    expect(leerEscala("start=0 end=10 step=1")).toEqual({ start: 0, end: 10, step: 1 });
    expect(leerEscala("start=0;end=100;step=5")).toEqual({ start: 0, end: 100, step: 5 });
  });

  it("escribe el 0 a 10 y conserva otros parámetros de la fila", () => {
    expect(escribirEscala({ start: 0, end: 10, step: 1 }, "start=1 end=10 step=1")).toBe("start=0 end=10 step=1");
    expect(escribirEscala({ start: 0, end: 10, step: 1 }, "start=1 end=10 step=1 tick_interval=2")).toBe("start=0 end=10 step=1 tick_interval=2");
  });

  it("avisa un máximo que no supera al mínimo y un intervalo que no avanza", () => {
    expect(avisoEscala({ start: 0, end: 10, step: 1 })).toBeNull();
    expect(avisoEscala({ start: 5, end: 5, step: 1 })).toBe("El máximo debe ser mayor que el mínimo.");
    expect(avisoEscala({ start: 0, end: 10, step: 0 })).toBe("El intervalo debe ser mayor que 0.");
  });

});
