/**
 * Geometría del gráfico en foco: con 1 a 4 gráficos en la escena, con y sin tarjeta, en foco, dos a la vista y relación,
 * ninguna caja sale de la lámina ni pisa a otra.
 */
import { describe, expect, it } from "vitest";

import {
  altoDeLaPareja,
  altoEnFoco,
  anchoDeLaBase,
  cajaDeLaTarjetaEnFoco,
  clavesDeLaRepisa,
  composicionDibujada,
  ESTADO_DE_FOCO,
  pasoDeFila,
  HILO,
  LINEA_DEL_PIE,
  lugarEnRepisa,
  repartirEnFoco,
  TITULO_DE_FOCO,
  ZONA_DE_FOCO,
  zonaDeFoco,
} from "./disposicion";
import { ALTO_DE_ESCENA, ANCHO_DE_ESCENA, dentroDe, sePisan, type Caja } from "./reparto";

const LAMINA: Caja = { x: 0, y: 0, w: ANCHO_DE_ESCENA, h: ALTO_DE_ESCENA };
const orden = (n: number) => Array.from({ length: n }, (_, i) => `u~${i + 1}`);

function cajas(n: number, visibles: string[], conTarjeta: boolean, relacion = false): [string, Caja][] {
  // Los que se ven no dependen de la repisa: con ellos se sabe si la hay, y con eso el alto de la zona.
  const vistos = repartirEnFoco(visibles, conTarjeta, relacion).map((b) => b.clave);
  const repisa = clavesDeLaRepisa(orden(n), vistos);
  const bloques = repartirEnFoco(visibles, conTarjeta, relacion, repisa.length > 0);
  const base = anchoDeLaBase(repisa.length);
  return [
    ["hilo", HILO],
    ["título", TITULO_DE_FOCO],
    ["estado", ESTADO_DE_FOCO],
    ...bloques.map((b): [string, Caja] => [b.clave, b]),
    ...(conTarjeta ? [["tarjeta", cajaDeLaTarjetaEnFoco()] as [string, Caja]] : []),
    ...repisa.map((k, i): [string, Caja] => [`repisa ${k}`, lugarEnRepisa(i, repisa.length)]),
    // El pie entero (la base, el nombre del estudio y el número): la repisa va encima de su línea, no dentro.
    ["pie", { x: 72, y: 652, w: base ?? 1136, h: 68 }],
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

  it("las medidas de la guía, con la zona que ganó el alto de la fila de fichas (2026-11-25)", () => {
    expect(repartirEnFoco(["a"], false)[0]).toMatchObject({ x: 72, y: 136, w: 1136, h: 448, zoom: 2 });
    expect(repartirEnFoco(["a"], true)[0]).toMatchObject({ x: 72, w: 664, h: 448, zoom: 1.62 });
    expect(cajaDeLaTarjetaEnFoco()).toEqual({ x: 776, y: 136, w: 432, h: 448 });
    // La zona termina antes del pie: entre los dos va la franja de la repisa.
    expect(ZONA_DE_FOCO.y + ZONA_DE_FOCO.h).toBe(584);
    expect(repartirEnFoco(["a", "b"], false).map((b) => [b.x, b.w])).toEqual([[72, 548], [660, 548]]);
    expect(repartirEnFoco(["a", "b"], false, true).map((b) => [b.x, b.w])).toEqual([[72, 484], [644, 564]]);
    // Con la tarjeta queda a la vista un solo gráfico.
    expect(repartirEnFoco(["a", "b"], true)).toHaveLength(1);
  });

  it("sin repisa ni tarjeta la franja de la repisa no se resta: la zona llega a 20 unidades del pie", () => {
    // Verificación final del 2026-11-25: con la franja siempre reservada, el foco comparado de una escala de cinco dejaba
    // fuera su primera opción con unos 110 px libres bajo el gráfico.
    expect(zonaDeFoco(false)).toEqual({ x: 72, y: 136, w: 1136, h: 496 });
    expect(repartirEnFoco(["a"], false, false, false)[0]).toMatchObject({ y: 136, h: 496 });
    expect(repartirEnFoco(["a", "b"], false, false, false).map((b) => b.h)).toEqual([496, 496]);
    expect(repartirEnFoco(["a", "b"], false, true, false).map((b) => b.h)).toEqual([496, 496]);
    const z = zonaDeFoco(false);
    expect(LINEA_DEL_PIE - (z.y + z.h)).toBe(20);
    // Con repisa, o con la tarjeta (que mide la zona de siempre), la franja queda.
    expect(zonaDeFoco(true)).toEqual(ZONA_DE_FOCO);
    expect(zonaDeFoco(false, true)).toEqual(ZONA_DE_FOCO);
    expect(repartirEnFoco(["a"], true, false, false)[0].h).toBe(448);
    expect(repartirEnFoco(["a"], false)[0].h).toBe(448);
  });

  it("la repisa: los demás gráficos, alineada a la derecha, más ancha con menos piezas", () => {
    expect(clavesDeLaRepisa(orden(4), ["u~2"])).toEqual(["u~1", "u~3", "u~4"]);
    expect(clavesDeLaRepisa(orden(1), ["u~1"])).toEqual([]);
    for (const n of [1, 2, 3]) {
      const l = lugarEnRepisa(n - 1, n);
      expect(l.x + l.w).toBe(1208);
      // En su franja: debajo de la zona y encima de la línea del pie, con aire a los dos lados.
      expect(l.y).toBeGreaterThan(ZONA_DE_FOCO.y + ZONA_DE_FOCO.h);
      expect(l.y + l.h).toBeLessThan(LINEA_DEL_PIE);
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
    expect(m({ filas: 2, natural: 120 })).toBeCloseTo(120 + 2 * 2.8 * 26);
    expect(m({ filas: 4, natural: 100, letra: 18 })).toBeCloseTo(100 + 4 * 2.4 * 18);
    expect(m({ filas: 2, natural: 120, comparado: true })).toBeCloseTo(120 + 2 * 1.5 * 26);
  });
  it("el tope es el alto real del lugar: sin repisa, un gráfico largo llega a 496 y no se queda en 448", () => {
    expect(m({ filas: 6, natural: 400, comparado: true, tope: 496 })).toBe(496);
    expect(m({ filas: 2, natural: 120, comparado: true, tope: 496 })).toBeCloseTo(120 + 2 * 1.5 * 26);
    expect(m({ tipo: "dona", filas: 3, tope: 496 })).toBe(496);
    // Sin tope, el de la zona con repisa.
    expect(m({ filas: 6, natural: 400 })).toBe(448);
  });
  it("una dona o un mapa toman el alto entero; junto a la tarjeta, también las filas de más de dos", () => {
    expect(m({ tipo: "dona", filas: 3 })).toBe(ZONA_DE_FOCO.h);
    expect(m({ tipo: "mapa_cobertura", filas: 0 })).toBe(ZONA_DE_FOCO.h);
    expect(m({ filas: 3, natural: 90, letra: 14, conTarjeta: true })).toBe(ZONA_DE_FOCO.h);
    expect(m({ filas: 2, natural: 90, letra: 14, conTarjeta: true })).toBeLessThan(ZONA_DE_FOCO.h);
  });
  it("dos a la vista terminan a la misma altura, salvo que uno tenga solo dos filas", () => {
    expect(altoDeLaPareja([300, 420], [4, 6])).toBe(420);
    expect(altoDeLaPareja([300, 464], [5, 0])).toBe(464);
    expect(altoDeLaPareja([200, 420], [2, 6])).toBeNull();
    expect(altoDeLaPareja([300], [4])).toBeNull();
  });
  it("el paso de fila en em, del que la hoja saca la barra con la proporción de la página (entre 0.8 y 1.5 en foco)", () => {
    expect(pasoDeFila(464, 5, 26)).toBeCloseTo(3.57, 2);
    expect(pasoDeFila(464, 12, 20)).toBeCloseTo(1.93, 2);
    // Sin filas o sin letra, el de partida de la escena.
    expect(pasoDeFila(464, 0, 20)).toBe(1.9);
    expect(pasoDeFila(464, 4, 0)).toBe(1.9);
  });
});

describe("gráfico y texto sin texto (R17)", () => {
  it("sin nada en la columna, el gráfico va a lo ancho; con algo, conserva su columna", () => {
    expect(composicionDibujada("uno-texto", 0)).toBe("uno-ancho");
    expect(composicionDibujada("uno-texto", 1)).toBe("uno-texto");
    expect(composicionDibujada("dos-lado", 0)).toBe("dos-lado");
  });
});
