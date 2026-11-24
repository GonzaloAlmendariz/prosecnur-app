/**
 * Geometría del gráfico en foco: con 1 a 4 gráficos en la escena, con y sin tarjeta, en foco, dos a la vista y relación,
 * ninguna caja sale de la lámina ni pisa a otra.
 */
import { describe, expect, it } from "vitest";

import {
  altoEnFoco,
  anchoDeLaBase,
  cajaDeLaTarjetaEnFoco,
  clavesDeLaRepisa,
  FICHAS_DE_FOCO,
  gruesoDeBarra,
  HILO,
  lugarEnRepisa,
  repartirEnFoco,
  TITULO_CON_FICHAS,
  TITULO_DE_FOCO,
  ZONA_DE_FOCO,
} from "./disposicion";
import { ALTO_DE_ESCENA, ANCHO_DE_ESCENA, dentroDe, sePisan, type Caja } from "./reparto";

const LAMINA: Caja = { x: 0, y: 0, w: ANCHO_DE_ESCENA, h: ALTO_DE_ESCENA };
const orden = (n: number) => Array.from({ length: n }, (_, i) => `u~${i + 1}`);

function cajas(n: number, visibles: string[], conTarjeta: boolean, relacion = false): [string, Caja][] {
  const bloques = repartirEnFoco(visibles, conTarjeta, relacion);
  const repisa = clavesDeLaRepisa(orden(n), bloques.map((b) => b.clave));
  const base = anchoDeLaBase(repisa.length);
  return [
    ["hilo", HILO],
    ["título", TITULO_CON_FICHAS],
    ["fichas", FICHAS_DE_FOCO],
    ...bloques.map((b): [string, Caja] => [b.clave, b]),
    ...(conTarjeta ? [["tarjeta", cajaDeLaTarjetaEnFoco()] as [string, Caja]] : []),
    ...repisa.map((k, i): [string, Caja] => [`repisa ${k}`, lugarEnRepisa(i, repisa.length)]),
    ["base", { x: 72, y: 652, w: base ?? 1016, h: 68 }],
    ["número", { x: 1112, y: 652, w: 96, h: 68 }],
  ];
}

const CASOS: [string, number, string[], boolean, boolean][] = [];
for (let n = 1; n <= 4; n += 1) {
  for (const conTarjeta of [false, true]) CASOS.push([`foco, ${n} gráficos${conTarjeta ? ", con tarjeta" : ""}`, n, ["u~1"], conTarjeta, false]);
  if (n > 1) {
    CASOS.push([`dos a la vista, ${n} gráficos`, n, ["u~1", "u~2"], false, false]);
    CASOS.push([`relación, ${n} gráficos`, n, ["u~1", "u~2"], false, true]);
    CASOS.push([`dos con tarjeta, ${n} gráficos`, n, ["u~1", "u~2"], true, false]);
  }
}

describe("geometría del foco", () => {
  it.each(CASOS)("%s: ninguna caja sale de la lámina ni pisa a otra", (_n, n, visibles, conTarjeta, relacion) => {
    const todas = cajas(n, visibles, conTarjeta, relacion);
    for (const [nombre, c] of todas) expect(dentroDe(c, LAMINA), nombre).toBe(true);
    for (let i = 0; i < todas.length; i += 1) for (let j = i + 1; j < todas.length; j += 1) expect(sePisan(todas[i][1], todas[j][1]), `${todas[i][0]} y ${todas[j][0]}`).toBe(false);
  });

  it("sin filtros, el título deja libre la zona", () => {
    expect(sePisan(TITULO_DE_FOCO, ZONA_DE_FOCO)).toBe(false);
    expect(dentroDe(TITULO_DE_FOCO, LAMINA)).toBe(true);
  });

  it("las medidas de la guía, con el alto de la fila de mandos repartido", () => {
    expect(repartirEnFoco(["a"], false)[0]).toMatchObject({ x: 72, y: 128, w: 1136, h: 504, zoom: 2 });
    expect(repartirEnFoco(["a"], true)[0]).toMatchObject({ x: 72, w: 664, h: 504, zoom: 1.62 });
    expect(cajaDeLaTarjetaEnFoco()).toEqual({ x: 776, y: 128, w: 432, h: 504 });
    expect(repartirEnFoco(["a", "b"], false).map((b) => [b.x, b.w])).toEqual([[72, 548], [660, 548]]);
    expect(repartirEnFoco(["a", "b"], false, true).map((b) => [b.x, b.w])).toEqual([[72, 484], [644, 564]]);
    // Con la tarjeta queda a la vista un solo gráfico.
    expect(repartirEnFoco(["a", "b"], true)).toHaveLength(1);
  });

  it("la repisa: los demás gráficos, alineada a la derecha, más ancha con menos piezas", () => {
    expect(clavesDeLaRepisa(orden(4), ["u~2"])).toEqual(["u~1", "u~3", "u~4"]);
    expect(clavesDeLaRepisa(orden(1), ["u~1"])).toEqual([]);
    for (const n of [1, 2, 3]) {
      const l = lugarEnRepisa(n - 1, n);
      expect(l.x + l.w).toBe(1088);
      expect(dentroDe(l.silueta, l)).toBe(true);
    }
    expect([1, 2, 3].map((n) => lugarEnRepisa(0, n).w)).toEqual([304, 258, 202]);
  });

  it("en la vista general de una página van los tres que siguen al de foco, dando la vuelta", () => {
    expect(clavesDeLaRepisa(orden(8), ["u~3"])).toEqual(["u~4", "u~5", "u~6"]);
    expect(clavesDeLaRepisa(orden(8), ["u~7"])).toEqual(["u~8", "u~1", "u~2"]);
  });

  it("la pareja de la tarjeta va primero", () => {
    expect(clavesDeLaRepisa(orden(4), ["u~1"], "u~3")).toEqual(["u~3", "u~2", "u~4"]);
  });
});

describe("alto de un gráfico en foco", () => {
  const m = (c: Partial<Parameters<typeof altoEnFoco>[0]>) => altoEnFoco({ tipo: "barras", comparado: false, filas: 5, natural: 200, letra: 26, conTarjeta: false, ...c });
  it("reparte el alto entre las filas sin pasar de la zona", () => {
    expect(m({})).toBe(ZONA_DE_FOCO.h);
    expect(m({ filas: 2, natural: 120 })).toBeCloseTo(120 + 2 * 2.8 * 26 + 40);
    expect(m({ filas: 4, natural: 100, letra: 18 })).toBeCloseTo(100 + 4 * 2.4 * 18 + 40);
    expect(m({ filas: 2, natural: 120, comparado: true })).toBeCloseTo(120 + 2 * 1.5 * 26 + 40);
  });
  it("una dona o un mapa toman el alto entero; junto a la tarjeta, también las filas de más de dos", () => {
    expect(m({ tipo: "dona", filas: 3 })).toBe(ZONA_DE_FOCO.h);
    expect(m({ tipo: "mapa_cobertura", filas: 0 })).toBe(ZONA_DE_FOCO.h);
    expect(m({ filas: 3, natural: 90, letra: 14, conTarjeta: true })).toBe(ZONA_DE_FOCO.h);
    expect(m({ filas: 2, natural: 90, letra: 14, conTarjeta: true })).toBeLessThan(ZONA_DE_FOCO.h);
  });
  it("el grueso de la barra, entre 0.8 y 1.5", () => {
    expect(gruesoDeBarra(464, 5, 26)).toBeCloseTo(1.21, 1);
    expect(gruesoDeBarra(464, 2, 26)).toBe(1.5);
    expect(gruesoDeBarra(464, 12, 20)).toBe(0.8);
    expect(gruesoDeBarra(464, 0, 20)).toBe(0.8);
  });
});
