import { describe, expect, it } from "vitest";
import { ordenDeDibujo } from "./useDibujoDeFondo";

const laminas = (n: number) => Array.from({ length: n }, (_, i) => ({ posicion: i + 1 }));

describe("orden de dibujo del lote de miniaturas", () => {
  it("la lámina activa va primero y luego sus vecinas, la siguiente antes que la anterior", () => {
    expect(ordenDeDibujo(laminas(6), 3).map((l) => l.posicion)).toEqual([3, 4, 2, 5, 1, 6]);
  });

  it("abierta en la penúltima, la activa no espera a las de antes", () => {
    expect(ordenDeDibujo(laminas(17), 16).slice(0, 3).map((l) => l.posicion)).toEqual([16, 17, 15]);
  });

  it("en la primera conserva el orden del informe", () => {
    expect(ordenDeDibujo(laminas(4), 1).map((l) => l.posicion)).toEqual([1, 2, 3, 4]);
  });
});
