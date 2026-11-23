import { describe, expect, it } from "vitest";

import { altoDeRejilla, filaBajoElPunto, filasMedidas, filasRecorridas, guiasDe, pasosDeRejilla, rectDe, rectEntre, seTocan, topDeFila } from "./geometriaLienzo";

// 12 columnas de 50 px con separación de 12: 12 * 50 + 11 * 12 = 732 px.
const pasos = pasosDeRejilla(732);

describe("geometría del lienzo", () => {
  it("una columna de 50 px más su separación es un paso de 62; una fila, 36 más 12", () => {
    expect(pasos).toEqual({ col: 62, fila: 48, separacion: 12 });
  });

  it("el rectángulo de un bloque no incluye la separación de su último borde", () => {
    expect(rectDe({ col: 1, fila: 2, ancho: 2, alto: 3 }, pasos)).toEqual({ left: 62, top: 96, width: 112, height: 132 });
  });

  it("con filas de partida, el desplazamiento se redondea a la fila más cercana", () => {
    expect(filasRecorridas(23, 0, [], pasos)).toBe(0);
    expect(filasRecorridas(25, 0, [], pasos)).toBe(1);
  });

  it("alto de la rejilla: filas ocupadas sin la última separación", () => {
    expect(altoDeRejilla(3, pasos)).toBe(132);
    expect(altoDeRejilla(0, pasos)).toBe(0);
  });

  it("las guías marcan los bordes que coinciden con otro bloque", () => {
    const hueco = rectDe({ col: 0, fila: 3, ancho: 4, alto: 2 }, pasos);
    const vecino = rectDe({ col: 0, fila: 0, ancho: 4, alto: 3 }, pasos);
    const lejos = rectDe({ col: 6, fila: 0, ancho: 2, alto: 2 }, pasos);
    const g = guiasDe(hueco, [vecino, lejos]);
    expect(g.x).toEqual([0, hueco.width]);
    expect(g.y).toEqual([]);
  });

  it("el marco de selección toca los bloques que cruza", () => {
    const marco = rectEntre({ x: 100, y: 100 }, { x: 10, y: 10 });
    expect(marco).toEqual({ left: 10, top: 10, width: 90, height: 90 });
    expect(seTocan(marco, rectDe({ col: 1, fila: 1, ancho: 1, alto: 1 }, pasos))).toBe(true);
    expect(seTocan(marco, rectDe({ col: 4, fila: 0, ancho: 1, alto: 1 }, pasos))).toBe(false);
  });

  it("lee los altos de fila resueltos de la rejilla", () => {
    expect(filasMedidas("36px 52.5px 36px")).toEqual([36, 52.5, 36]);
    expect(filasMedidas("none")).toEqual([]);
  });

  it("con filas de alto distinto, el borde salta al límite de fila más cercano", () => {
    // Filas de 36, 120 (crecida por el contenido) y 36, con separación de 12.
    const filas = [36, 120, 36];
    expect(topDeFila(2, filas, pasos)).toBe(36 + 12 + 120 + 12);
    // Desde la fila 1, bajar 60 px queda más cerca del inicio de la 1 que del de la 2 (132 px más abajo).
    expect(filasRecorridas(60, 1, filas, pasos)).toBe(0);
    expect(filasRecorridas(100, 1, filas, pasos)).toBe(1);
    // Subir más allá de la primera fila se queda en la 0.
    expect(filasRecorridas(-500, 2, filas, pasos)).toBe(-2);
    // Más allá de lo medido, filas del alto de partida.
    expect(filasRecorridas(48 * 2, 3, filas, pasos)).toBe(2);
  });

  it("la fila bajo el puntero cuenta las filas que crecieron con su contenido", () => {
    // Filas de 36, 100 y 36 px con separación de 12: empiezan en 0, 48 y 160.
    const filas = [36, 100, 36];
    expect(filaBajoElPunto(-5, filas, pasos)).toBe(0);
    expect(filaBajoElPunto(10, filas, pasos)).toBe(0);
    expect(filaBajoElPunto(60, filas, pasos)).toBe(1);
    expect(filaBajoElPunto(150, filas, pasos)).toBe(1);
    expect(filaBajoElPunto(170, filas, pasos)).toBe(2);
    // Más allá de las medidas, filas del alto de partida (48 px con su separación): la 3 empieza en 208.
    expect(filaBajoElPunto(260, filas, pasos)).toBe(4);
  });
});
