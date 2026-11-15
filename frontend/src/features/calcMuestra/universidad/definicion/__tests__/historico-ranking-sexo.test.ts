/**
 * RankingDesempenoCard: cuando la base no trae el sexo de quienes
 * respondieron, la columna no dice "0, 0" sino la causa; y "Quedan fuera 0
 * aulas" no se escribe.
 */
import { describe, expect, it } from "vitest";
import { baseSinSexo, textoQuedanFuera } from "../rankingSexo";

describe("ranking: sexo y descartadas", () => {
  it("todo en cero o sin dato con efectivas es base sin sexo", () => {
    expect(baseSinSexo([{ efectivasMujeres: 0, efectivasHombres: 0, efectivas: 20 }, { efectivasMujeres: null, efectivasHombres: null, efectivas: 18 }])).toBe(true);
    expect(baseSinSexo([{ efectivasMujeres: 9, efectivasHombres: 7, efectivas: 16 }])).toBe(false);
    expect(baseSinSexo([])).toBe(false);
  });

  it("las descartadas solo se nombran si hay", () => {
    expect(textoQuedanFuera(0, 0)).toBe("");
    expect(textoQuedanFuera(1, 0)).toBe(" Queda fuera 1 aula más chica.");
    expect(textoQuedanFuera(4, 2)).toBe(" Quedan fuera 4 aulas más chicas y 2 con más efectivas que elegibles.");
    expect(textoQuedanFuera(0, 2)).toBe(" Quedan fuera 2 aulas con más efectivas que elegibles.");
  });
});
