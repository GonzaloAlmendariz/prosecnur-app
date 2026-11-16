import { describe, expect, it } from "vitest";
import { PESO_DE_LO_QUE_SE_LEE, cajaDeMarcador, cajasDeSegmento, colocarRotulos, lugarSobreLaLinea, type CajaOcupada } from "./rotulosDeManzana";

const cruzan = (a: CajaOcupada, b: CajaOcupada) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const LIMITES = { x0: 0, y0: 0, x1: 600, y1: 400 };

describe("rótulos de manzana en GPS de la jornada y en el mapa del caso", () => {
  const r66 = { texto: "R66.1", x: 300, arriba: 200, abajo: 260, ancho: 34 };

  it("sin nada encima, el rótulo va sobre el borde de arriba de su manzana", () => {
    const [rotulo] = colocarRotulos([r66], [], LIMITES);
    expect([rotulo.x, rotulo.y]).toEqual([300, 188]);
  });

  it("un marcador sobre el borde de arriba lo aparta: ninguna letra queda bajo el 5, el 2 ni el 4", () => {
    const marcadores = [cajaDeMarcador(296, 188), cajaDeMarcador(310, 186), cajaDeMarcador(285, 190)];
    const [rotulo] = colocarRotulos([r66], marcadores, LIMITES);
    for (const marcador of marcadores) expect(cruzan(rotulo.caja, marcador)).toBe(false);
  });

  it("la línea punteada al borde no cruza el rótulo", () => {
    const linea = cajasDeSegmento(300, 120, 300, 200);
    const [rotulo] = colocarRotulos([{ ...r66, texto: "UMP 12" }], linea, LIMITES);
    expect(linea.some((caja) => cruzan(rotulo.caja, caja))).toBe(false);
  });

  it("dos rótulos vecinos no se pisan entre sí", () => {
    const [a, b] = colocarRotulos([r66, { ...r66, texto: "UMP 61", x: 310 }], [], LIMITES);
    expect(cruzan(a.caja, b.caja)).toBe(false);
  });

  it("si todo alrededor está tomado, cruza un camino antes que tapar un marcador (1024 px: R66.1 bajo el 5)", () => {
    // Caminos que cruzan todos los candidatos menos el de arriba al centro, y en ese está el marcador 5.
    const caminos = [
      ...cajasDeSegmento(200, 188, 275, 188),
      ...cajasDeSegmento(325, 188, 420, 188),
      ...cajasDeSegmento(200, 272, 420, 272),
      ...cajasDeSegmento(200, 290, 420, 290),
    ];
    const cinco = cajaDeMarcador(300, 188);
    const [rotulo] = colocarRotulos([r66], [...caminos, cinco], LIMITES);
    expect(cruzan(rotulo.caja, cinco)).toBe(false);
  });

  it("no sale del área libre del mapa si cabe dentro", () => {
    const [rotulo] = colocarRotulos([{ ...r66, arriba: 6, abajo: 60 }], [], LIMITES);
    expect(rotulo.caja.y0).toBeGreaterThanOrEqual(0);
  });
});

describe("la cifra de la línea al borde (cuarta ronda, N1)", () => {
  const cruzanCifra = (a: CajaOcupada, b: CajaOcupada) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

  it("sin nada encima va al medio del tramo", () => {
    const lugar = lugarSobreLaLinea({ x0: 100, y0: 100, x1: 300, y1: 100, ancho: 50, alto: 20, ocupadas: [] });
    expect([lugar?.x, lugar?.y]).toEqual([200, 100]);
  });

  it("un marcador al medio la corre sobre la línea al primer punto libre: no queda bajo el 6 (\"8.□ km\")", () => {
    const seis = cajaDeMarcador(200, 100);
    const lugar = lugarSobreLaLinea({ x0: 100, y0: 100, x1: 300, y1: 100, ancho: 50, alto: 20, ocupadas: [seis] });
    expect(lugar).not.toBeNull();
    expect(cruzanCifra(lugar!.caja, seis)).toBe(false);
    expect(lugar!.y).toBe(100);
    // El más cercano al medio que queda libre: el marcador (13 px) más media pastilla (25 px).
    expect(Math.abs(lugar!.x - 200)).toBeLessThanOrEqual(13 + 25 + 6);
  });

  it("los rótulos de manzana y la zona libre también cuentan; si nada queda libre, pisa lo que menos pesa", () => {
    const rotulo = { x0: 150, y0: 90, x1: 260, y1: 110, peso: PESO_DE_LO_QUE_SE_LEE };
    const limites = { x0: 0, y0: 0, x1: 280, y1: 400 };
    const lugar = lugarSobreLaLinea({ x0: 100, y0: 100, x1: 300, y1: 100, ancho: 40, alto: 20, ocupadas: [rotulo], limites });
    expect(cruzanCifra(lugar!.caja, rotulo)).toBe(false);
    expect(lugar!.caja.x1).toBeLessThanOrEqual(280);
    const camino = cajasDeSegmento(100, 100, 300, 100);
    const tapada = lugarSobreLaLinea({ x0: 100, y0: 100, x1: 300, y1: 100, ancho: 40, alto: 20, ocupadas: [...camino, cajaDeMarcador(200, 100)] });
    expect(cruzanCifra(tapada!.caja, cajaDeMarcador(200, 100))).toBe(false);
  });
});
