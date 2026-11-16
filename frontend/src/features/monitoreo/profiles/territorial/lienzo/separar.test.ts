import { describe, expect, it } from "vitest";
import { apilarRotulos, flechaAlBorde, flechaFueraDeLoLibre, objetivoEn, reservaMedida, separarEnEspiral, seTocanEnPantalla, ubicarRotuloLibre, RADIO_DE_CLIC } from "./separar";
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

describe("rótulos que no se pisan", () => {
  it("un rótulo de manzana tapado por dos marcadores se aparta hasta quedar libre", () => {
    const ocupadas = [{ x: 90, y: 90, w: 24, h: 24 }, { x: 120, y: 90, w: 24, h: 24 }];
    const puesto = ubicarRotuloLibre({ x: 120, y: 100, w: 140, h: 16 }, ocupadas);
    expect(puesto.movido).toBe(true);
    const caja = { x: puesto.x - 70, y: puesto.y - 8, w: 140, h: 16 };
    for (const otra of ocupadas) expect(seTocanEnPantalla(caja, otra, 3)).toBe(false);
  });

  it("si su lugar está libre, no se mueve", () => {
    expect(ubicarRotuloLibre({ x: 300, y: 300, w: 100, h: 16 }, [{ x: 0, y: 0, w: 20, h: 20 }])).toEqual({ x: 300, y: 300, movido: false });
  });

  it("Los Olivos y San Martín de Porres: el de más abajo baja hasta no rozar", () => {
    const cajas = [
      { x: 400, y: 200, w: 120, h: 43 },
      { x: 470, y: 230, w: 160, h: 43 },
      { x: 900, y: 210, w: 120, h: 43 },
    ];
    const puestos = apilarRotulos(cajas, 6);
    expect(puestos[0]).toEqual({ x: 400, y: 200 });
    expect(puestos[1].y).toBeGreaterThanOrEqual(200 + 43 + 6);
    // El que está lejos a los lados no se mueve.
    expect(puestos[2]).toEqual({ x: 900, y: 210 });
  });

  it("al bajar bajo uno no queda encima de otro que ya estaba más abajo", () => {
    const puestos = apilarRotulos([
      { x: 0, y: 0, w: 100, h: 40 },
      { x: 0, y: 60, w: 100, h: 40 },
      { x: 10, y: 20, w: 100, h: 40 },
    ], 6);
    const ys = puestos.map((p) => p.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i += 1) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(46);
  });

  it("dos UMP en el mismo punto, al zoom del distrito, quedan con aire entre sus discos de 24 px", () => {
    const separados = separarEnEspiral([{ px: 200, py: 200 }, { px: 202, py: 201 }, { px: 199, py: 203 }], 28);
    for (let i = 0; i < separados.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        expect(Math.hypot(separados[i].sx - separados[j].sx, separados[i].sy - separados[j].sy)).toBeGreaterThanOrEqual(24 + 4);
      }
    }
  });
});

describe("espiral que no pisa las píldoras de los grupos", () => {
  it("un marcador suelto encima de una píldora se abre fuera de ella", () => {
    const pildora = { x: 80, y: 89, w: 53, h: 25 };
    const [puesto] = separarEnEspiral([{ px: 100, py: 100 }], 28, [pildora]);
    const caja = { x: puesto.sx - 14, y: puesto.sy - 14, w: 28, h: 28 };
    expect(seTocanEnPantalla(caja, pildora)).toBe(false);
  });

  it("sin píldoras se comporta como antes", () => {
    expect(separarEnEspiral([{ px: 0, py: 0 }, { px: 100, py: 0 }], 28)).toEqual([
      { px: 0, py: 0, sx: 0, sy: 0 },
      { px: 100, py: 0, sx: 100, sy: 0 },
    ]);
  });
});
