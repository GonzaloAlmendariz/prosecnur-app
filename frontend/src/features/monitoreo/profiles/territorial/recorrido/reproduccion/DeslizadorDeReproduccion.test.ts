import { describe, expect, it } from "vitest";
import { movimientoDeLaPerilla, PASO_DE_REPRODUCCION_MS } from "./DeslizadorDeReproduccion";

describe("DeslizadorDeReproduccion", () => {
  it("durante la reproducción la perilla avanza lineal un paso entero", () => {
    expect(movimientoDeLaPerilla(true, 3, 2)).toBe("paso");
    // Si el componente se vuelve a montar a mitad de la reproducción, sigue deslizándose.
    expect(movimientoDeLaPerilla(true, 3, 3)).toBe("paso");
  });

  it("al volver al principio, arrastrar o pausar llega rápido", () => {
    expect(movimientoDeLaPerilla(true, 0, 11)).toBe("rapido");
    expect(movimientoDeLaPerilla(false, 5, 4)).toBe("rapido");
  });

  it("el último paso (10 a 11) también se desliza, aunque la reproducción ya terminó en ese render", () => {
    expect(movimientoDeLaPerilla(false, 11, 10, { reproduciaAntes: true, total: 11 })).toBe("paso");
    // Arrastrar o pausar sigue siendo rápido: sin reproducción previa, otro salto o sin llegar al final.
    expect(movimientoDeLaPerilla(false, 11, 10, { reproduciaAntes: false, total: 11 })).toBe("rapido");
    expect(movimientoDeLaPerilla(false, 11, 9, { reproduciaAntes: true, total: 11 })).toBe("rapido");
    expect(movimientoDeLaPerilla(false, 7, 6, { reproduciaAntes: true, total: 11 })).toBe("rapido");
    expect(movimientoDeLaPerilla(false, 10, 10, { reproduciaAntes: true, total: 11 })).toBe("rapido");
  });

  it("un paso dura menos de un segundo", () => {
    expect(PASO_DE_REPRODUCCION_MS).toBeLessThan(1000);
    expect(PASO_DE_REPRODUCCION_MS).toBeGreaterThan(700);
  });
});
