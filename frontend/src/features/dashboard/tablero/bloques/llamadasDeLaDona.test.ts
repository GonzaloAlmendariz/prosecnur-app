/**
 * La dona del prototipo (`bloques.js`, `dona`; `22-v18-lec-galeria-acnur_acg-1440`) lleva alrededor del anillo una
 * llamada por porción con su cifra, unida por una guía, cuando hay espacio. Las llamadas de un mismo lado no se pisan:
 * de arriba abajo, cada una queda al menos a un paso de la anterior. Las porciones de menos del 3 % no llevan llamada.
 */
import { describe, expect, it } from "vitest";
import { llamadasDeLaDona, PASO_DE_LLAMADA } from "./llamadasDeLaDona";

const arco = (clave: string, desde: number, largo: number) => ({ clave, desde, largo });

describe("llamadas de la dona", () => {
  it("una por porción de 3 % o más, a su lado del anillo", () => {
    const ll = llamadasDeLaDona([arco("a", 0, 50), arco("b", 50, 48), arco("c", 98, 2)]);
    expect(ll.map((l) => [l.clave, l.lado])).toEqual([["a", "der"], ["b", "izq"]]);
    // La guía sale del borde del anillo y termina en la llamada, a la altura de su texto.
    for (const l of ll) {
      expect(l.guia).toHaveLength(3);
      expect(l.guia[2][1]).toBe(l.y);
    }
  });

  it("las de un mismo lado no se pisan: seis porciones iguales a la derecha quedan a un paso al menos", () => {
    const ll = llamadasDeLaDona([0, 1, 2, 3, 4, 5].map((k) => arco(String(k), k * 8, 8)));
    const ys = ll.filter((l) => l.lado === "der").map((l) => l.y).sort((a, b) => a - b);
    for (let k = 1; k < ys.length; k++) expect(ys[k] - ys[k - 1]).toBeGreaterThanOrEqual(PASO_DE_LLAMADA - 1e-9);
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });
});

describe("cuándo caben", () => {
  it("en un marco ancho sí; en uno angosto, bajo o sin medir, no", async () => {
    const { caben } = await import("./Dona");
    expect(caben(600, 320)).toBe(true);
    expect(caben(400, 400)).toBe(true);
    expect(caben(200, 400)).toBe(false);
    expect(caben(600, 120)).toBe(false);
    expect(caben(0, 0)).toBe(false);
  });
});
