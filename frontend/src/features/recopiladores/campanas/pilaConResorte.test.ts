import { describe, expect, it } from "vitest";

import { pasoDeResorte, type Resorte } from "./pilaConResorte";

const simular = (desde: number, objetivo: number, segundos: number) => {
  let r: Resorte = { pos: desde, vel: 0 };
  let maximo = desde;
  for (let t = 0; t < segundos; t += 1 / 120) {
    r = pasoDeResorte(r, objetivo, 1 / 120);
    maximo = Math.max(maximo, r.pos);
  }
  return { r, maximo };
};

describe("pasoDeResorte", () => {
  it("llega al objetivo en menos de medio segundo", () => {
    const { r } = simular(0, 100, 0.5);
    expect(Math.abs(r.pos - 100)).toBeLessThan(0.5);
    expect(Math.abs(r.vel)).toBeLessThan(5);
  });

  it("no rebota de forma visible: se pasa del objetivo menos de 1 px en un salto de 100", () => {
    const { maximo } = simular(0, 100, 1);
    expect(maximo).toBeLessThan(101);
  });

  it("queda quieto si ya está en el objetivo", () => {
    expect(pasoDeResorte({ pos: 40, vel: 0 }, 40, 1 / 60)).toEqual({ pos: 40, vel: 0 });
  });
});
