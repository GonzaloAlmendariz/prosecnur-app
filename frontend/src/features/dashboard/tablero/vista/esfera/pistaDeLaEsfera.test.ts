/** La causa de una herramienta apagada no tapa el nombre de la vecina ni sale del contenedor. */
import { describe, expect, it } from "vitest";

import { lugarDeLaPista } from "./pistaDeLaEsfera";

const contenedor = { x: 0, y: 0, w: 1000, h: 600 };
const circulo = { x: 400, y: 300, w: 46, h: 46 };
const pista = { w: 220, h: 32 };
const tapa = (p: { x: number; y: number }, o: { x: number; y: number; w: number; h: number }) =>
  p.x < o.x + o.w && p.x + pista.w > o.x && p.y < o.y + o.h && p.y + pista.h > o.y;

describe("dónde va la causa", () => {
  it("del lado contrario al nombre, si está libre", () => {
    expect(lugarDeLaPista(pista, circulo, true, contenedor, [])).toEqual({ x: 313, y: 354 });
    expect(lugarDeLaPista(pista, circulo, false, contenedor, [])).toEqual({ x: 313, y: 260 });
  });
  it("si abajo está el nombre de la vecina, va a otro lado sin taparlo", () => {
    const vecina = { x: 330, y: 360, w: 90, h: 14 };
    const p = lugarDeLaPista(pista, circulo, true, contenedor, [vecina]);
    expect(tapa(p, vecina)).toBe(false);
    expect(tapa(p, circulo)).toBe(false);
  });
  it("no sale del contenedor", () => {
    const p = lugarDeLaPista(pista, { x: 970, y: 570, w: 46, h: 46 }, true, contenedor, []);
    expect(p.x + pista.w).toBeLessThanOrEqual(994);
    expect(p.y + pista.h).toBeLessThanOrEqual(596);
  });

  it("con los cuatro lados ocupados, va más lejos antes que tapar", () => {
    const ocupados = [
      { x: 300, y: 350, w: 260, h: 30 },
      { x: 300, y: 262, w: 260, h: 30 },
      { x: 454, y: 300, w: 200, h: 46 },
      { x: 150, y: 300, w: 242, h: 46 },
    ];
    const p = lugarDeLaPista(pista, circulo, true, contenedor, ocupados);
    expect(ocupados.some((o) => tapa(p, o))).toBe(false);
    expect(tapa(p, circulo)).toBe(false);
  });
});
