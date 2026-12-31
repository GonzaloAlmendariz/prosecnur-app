import { describe, expect, it } from "vitest";
import { primerNivelQueCabe, type NivelDeFiltros } from "./useNivelDeFiltros";

describe("primerNivelQueCabe", () => {
  it("se queda en el primer nivel que cabe y no prueba los siguientes", () => {
    const probados: NivelDeFiltros[] = [];
    expect(primerNivelQueCabe([0, 1, 2], (nivel) => { probados.push(nivel); return nivel >= 1; })).toBe(1);
    expect(probados).toEqual([0, 1]);
  });

  it("si ninguno cabe usa el último, con todo lo que puede pasar al menú", () => {
    expect(primerNivelQueCabe([0, 2], () => false)).toBe(2);
  });
});
