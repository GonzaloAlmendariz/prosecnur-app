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

  it("un paso dura menos de un segundo", () => {
    expect(PASO_DE_REPRODUCCION_MS).toBeLessThan(1000);
    expect(PASO_DE_REPRODUCCION_MS).toBeGreaterThan(700);
  });
});
