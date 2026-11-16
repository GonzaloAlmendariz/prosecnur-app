import { describe, expect, it } from "vitest";
import { agruparQueSeTocan, centroDeGrupo, debeAgrupar } from "./agrupar";

describe("marcadores agrupados", () => {
  it("los que se tocan van juntos, también encadenados", () => {
    const grupos = agruparQueSeTocan([
      { id: "a", px: 0, py: 0 },
      { id: "b", px: 20, py: 0 },
      { id: "c", px: 40, py: 0 },
      { id: "d", px: 200, py: 0 },
    ], 28);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["a", "b", "c"], ["d"]]);
  });

  it("los que no se tocan quedan solos y en su orden", () => {
    const grupos = agruparQueSeTocan([{ id: "x", px: 100, py: 0 }, { id: "y", px: 0, py: 0 }], 28);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["x"], ["y"]]);
  });

  it("el orden de entrada se conserva dentro del grupo aunque se unan desde el final", () => {
    const grupos = agruparQueSeTocan([
      { id: "a", px: 0, py: 0 },
      { id: "b", px: 100, py: 0 },
      { id: "c", px: 50, py: 0 },
    ], 60);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["a", "b", "c"]]);
  });

  it("el marcador del grupo va al centro de sus miembros", () => {
    expect(centroDeGrupo([{ px: 0, py: 0 }, { px: 20, py: 10 }])).toEqual({ x: 10, y: 5 });
  });

  it("de lejos se agrupa; de cerca vuelve la espiral", () => {
    expect(debeAgrupar(0.02)).toBe(true);
    expect(debeAgrupar(0.9)).toBe(false);
    expect(debeAgrupar(Number.NaN)).toBe(false);
  });
});
