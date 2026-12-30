import { describe, expect, it } from "vitest";
import { conSubtitulo, RENGLON_SUBTITULO } from "./subtituloMaqueta";

describe("subtítulo de una lámina con varios gráficos", () => {
  it("baja solo la primera fila de gráficos y conserva su borde inferior", () => {
    const [a, b, c] = conSubtitulo([{ rect: { x: 0, y: 0.2, w: 0.5, h: 0.3 } }, { rect: { x: 0.5, y: 0.2, w: 0.5, h: 0.6 } }, { rect: { x: 0, y: 0.5, w: 0.5, h: 0.3 } }]);
    expect(a.rect.y).toBeCloseTo(0.2 + RENGLON_SUBTITULO);
    expect(a.rect.y + a.rect.h).toBeCloseTo(0.5);
    expect(b.rect.y + b.rect.h).toBeCloseTo(0.8);
    expect(c.rect).toEqual({ x: 0, y: 0.5, w: 0.5, h: 0.3 });
  });
  it("con una sola fila usa el aire que hay hasta el pie", () => {
    const [a] = conSubtitulo([{ rect: { x: 0, y: 0.2, w: 0.5, h: 0.6 } }, { rect: { x: 0.5, y: 0.2, w: 0.5, h: 0.6 } }]);
    expect(a.rect.h).toBeCloseTo(0.585);
  });
});
