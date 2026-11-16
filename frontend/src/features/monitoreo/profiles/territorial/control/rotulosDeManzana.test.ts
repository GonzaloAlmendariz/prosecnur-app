import { describe, expect, it } from "vitest";
import { cajaDeMarcador, cajasDeSegmento, colocarRotulos, type CajaOcupada } from "./rotulosDeManzana";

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
