import { describe, expect, it } from "vitest";
import { flechaAlBorde, flechaFueraDeLoLibre, objetivoEn, reservaMedida, separarEnEspiral, RADIO_DE_CLIC } from "./separar";
import { cajaQueAbarca } from "./geometria";

describe("marcadores que se pisan", () => {
  it("el primero queda en su lugar y los demás se abren a la distancia mínima", () => {
    const puntos = separarEnEspiral([{ px: 100, py: 100 }, { px: 101, py: 100 }, { px: 100, py: 102 }], 22);
    expect(puntos[0]).toMatchObject({ sx: 100, sy: 100 });
    for (let i = 0; i < puntos.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        expect(Math.hypot(puntos[i].sx - puntos[j].sx, puntos[i].sy - puntos[j].sy)).toBeGreaterThanOrEqual(22);
      }
    }
  });

  it("los que no se pisan no se mueven", () => {
    const puntos = separarEnEspiral([{ px: 0, py: 0 }, { px: 100, py: 0 }]);
    expect(puntos.map((p) => [p.sx, p.sy])).toEqual([[0, 0], [100, 0]]);
  });
});

describe("zona de clic en pantalla", () => {
  const objetivos = [
    { clave: "u:56", x: 100, y: 100, r: RADIO_DE_CLIC },
    { clave: "u:57", x: 130, y: 100, r: RADIO_DE_CLIC },
  ];

  it("un clic a 17 px del centro cae en el marcador, aunque abajo haya una manzana", () => {
    expect(objetivoEn(objetivos, 100, 117)?.clave).toBe("u:56");
  });

  it("fuera del radio no hay objetivo", () => {
    expect(objetivoEn(objetivos, 100, 125)).toBeNull();
  });

  it("entre dos marcadores gana el más cercano", () => {
    expect(objetivoEn(objetivos, 118, 100)?.clave).toBe("u:57");
  });
});

describe("flecha al borde", () => {
  it("un punto visible no lleva flecha", () => {
    expect(flechaAlBorde(200, 200, 800, 600)).toBeNull();
  });

  it("un punto a la derecha va al borde derecho, dentro de la franja libre", () => {
    const flecha = flechaAlBorde(2000, 300, 800, 600);
    expect(flecha).not.toBeNull();
    expect(flecha!.x).toBeCloseTo(800 - 24);
    expect(flecha!.y).toBeGreaterThanOrEqual(60);
    expect(flecha!.y).toBeLessThanOrEqual(600 - 70);
  });

  it("un punto arriba no se pone bajo la miga", () => {
    const flecha = flechaAlBorde(400, -500, 800, 600);
    expect(flecha!.y).toBeCloseTo(60);
  });
});

describe("geometría del lienzo", () => {
  it("la caja abarca cajas y puntos, y sin nada es null", () => {
    expect(cajaQueAbarca([[0, 0, 10, 10]], [[20, -5]])).toEqual([0, -5, 20, 10]);
    expect(cajaQueAbarca([])).toBeNull();
  });
});

describe("franja libre medida", () => {
  it("la reserva de abajo es la altura real de la leyenda, la escala y el zoom", () => {
    expect(reservaMedida(600, 540).abajo).toBe(60);
    expect(reservaMedida(600, undefined).abajo).toBe(70);
  });

  it("un formulario visible pero bajo la leyenda se dibuja como flecha en la franja libre", () => {
    const reserva = reservaMedida(600, 520);
    const flecha = flechaFueraDeLoLibre(400, 560, 800, 600, reserva);
    expect(flecha).not.toBeNull();
    expect(flecha!.y).toBeLessThanOrEqual(520);
    expect(flechaFueraDeLoLibre(400, 300, 800, 600, reserva)).toBeNull();
  });
});
