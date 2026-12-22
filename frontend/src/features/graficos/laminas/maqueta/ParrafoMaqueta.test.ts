import { describe, expect, test } from "vitest";
import { unionDeRects, zonaParrafo } from "./ParrafoMaqueta";

describe("hueco del párrafo en la maqueta", () => {
  test("con dos gráficos lado a lado y texto arriba, el párrafo va arriba", () => {
    const izq = { x: 0.04, y: 0.4, w: 0.44, h: 0.5 };
    const der = { x: 0.52, y: 0.4, w: 0.44, h: 0.5 };
    const zona = zonaParrafo(unionDeRects([izq, der]));
    expect(zona?.y).toBeCloseTo(0.17);
    expect((zona?.y ?? 0) + (zona?.h ?? 0)).toBeLessThan(0.4);
  });

  test("con un gráfico a la izquierda, el párrafo va a su derecha", () => {
    const zona = zonaParrafo(unionDeRects([{ x: 0.04, y: 0.25, w: 0.55, h: 0.65 }]));
    expect(zona?.x).toBeGreaterThan(0.59);
  });

  test("sin ranuras no hay hueco", () => {
    expect(zonaParrafo(unionDeRects([]))).toBeNull();
  });
});
