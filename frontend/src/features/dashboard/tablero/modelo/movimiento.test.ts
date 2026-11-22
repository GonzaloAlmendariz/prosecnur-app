import { describe, expect, it } from "vitest";

import { conAnimacion, curvaSalida, deberiaContar, escalonDe, leerAnimacion, milisegundos, resumenDeAnimacion, sentidoDeCambio, valorEnElTiempo } from "./movimiento";

describe("movimiento del tablero (diseño, sección 6)", () => {
  it("el escalonado de entrada no pasa de 90 ms de retardo (contrato movimiento)", () => {
    expect([0, 1, 2, 3, 4, 9].map((i) => escalonDe(i) * 30)).toEqual([0, 30, 60, 90, 90, 90]);
  });

  it("la curva de salida va de 0 a 1 y frena al final", () => {
    expect(curvaSalida(0)).toBe(0);
    expect(curvaSalida(1)).toBe(1);
    expect(curvaSalida(0.5)).toBeGreaterThan(0.5);
  });

  it("una cifra que cambia de corte va del valor anterior al nuevo sin pasar por cero", () => {
    const pasos = [0, 0.25, 0.5, 0.75, 1].map((t) => valorEnElTiempo(40, 60, t));
    expect(pasos[0]).toBe(40);
    expect(pasos[4]).toBe(60);
    expect(Math.min(...pasos)).toBeGreaterThanOrEqual(40);
  });

  it("una cifra oculta o sin valor anterior no cuenta: aparece su estado final", () => {
    expect(deberiaContar(null, 10, false)).toBe(false);
    expect(deberiaContar(10, null, false)).toBe(false);
    expect(deberiaContar(10, 20, true)).toBe(false);
    expect(deberiaContar(10, 20, false)).toBe(true);
    expect(deberiaContar(20, 20, false)).toBe(false);
  });

  it("el sentido del cambio de página sale del orden de las páginas", () => {
    const ids = ["p1", "p2", "p3"];
    expect(sentidoDeCambio(ids, "p1", "p3")).toBe(1);
    expect(sentidoDeCambio(ids, "p3", "p2")).toBe(-1);
    expect(sentidoDeCambio(ids, null, "p2")).toBe(0);
  });

  it("lee duraciones de tokens en ms o s, con respaldo", () => {
    expect(milisegundos("220ms", 1)).toBe(220);
    expect(milisegundos(" 0.42s", 1)).toBe(420);
    expect(milisegundos("", 300)).toBe(300);
  });
});

describe("animación de cada bloque (E5)", () => {
  it("lee la forma del documento de partida y acota la duración", () => {
    expect(leerAnimacion({ entrada: "subir", duracion: 400 })).toEqual({ entrada: "sube", duracion: 400, transicion: true });
    expect(leerAnimacion({ entrada: "aparece", duracion: 1234, transicion: false })).toEqual({ entrada: "aparece", duracion: 800, transicion: false });
    expect(leerAnimacion({ duracion: 333 }).duracion).toBe(350);
    expect(leerAnimacion({ entrada: "otra" }).entrada).toBe("sube");
  });

  it("lo que vuelve al de partida no se escribe", () => {
    expect(conAnimacion({}, { entrada: "ninguna" })).toEqual({ entrada: "ninguna" });
    expect(conAnimacion({ entrada: "ninguna", otra: 1 }, { entrada: "sube" })).toEqual({ otra: 1 });
    expect(conAnimacion({}, { duracion: 610 })).toEqual({ duracion: 600 });
  });

  it("resume la animación para el grupo cerrado", () => {
    expect(resumenDeAnimacion({ entrada: "sube", duracion: 400, transicion: true })).toBe("Sube, 400 ms");
    expect(resumenDeAnimacion({ entrada: "ninguna", duracion: 400, transicion: true })).toBe("Sin animación");
  });
});
