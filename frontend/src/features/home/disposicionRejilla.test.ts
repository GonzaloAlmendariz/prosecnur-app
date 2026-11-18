import { describe, expect, it } from "vitest";
import { disponerRejilla } from "./disposicionRejilla";

// Anchos útiles aproximados de la rejilla en cada ventana de la matriz (ventana menos el relleno del Home).
const ANCHO = { 1710: 1640, 1440: 1380, 1366: 1310, 1280: 1230, 1024: 1000 } as const;
const ALTO = { 1710: 1107, 1440: 1000, 1366: 768, 1280: 720, 1024: 600 } as const;

function en(ventana: keyof typeof ANCHO, tarjetas: number) {
  return disponerRejilla({ tarjetas, ancho: ANCHO[ventana], altoVentana: ALTO[ventana] });
}

describe("disponerRejilla", () => {
  it("ninguna celda vacía: la última fila llena o repartida a todo el ancho", () => {
    expect(en(1440, 5)).toEqual({ columnas: 3, filas: [3, 2] });
    expect(en(1440, 7)).toEqual({ columnas: 4, filas: [4, 3] });
    expect(en(1440, 6)).toEqual({ columnas: 3, filas: [3, 3] });
    expect(en(1440, 8)).toEqual({ columnas: 4, filas: [4, 4] });
  });

  it("4 tarjetas en una fila donde caben, y 2 + 2 antes que 3 + 1", () => {
    expect(en(1710, 4)).toEqual({ columnas: 4, filas: [4] });
    expect(en(1280, 4)).toEqual({ columnas: 4, filas: [4] });
    expect(disponerRejilla({ tarjetas: 4, ancho: 960, altoVentana: 900 })).toEqual({ columnas: 2, filas: [2, 2] });
  });

  it("ventana baja: hasta 4 tarjetas en una fila si cada una conserva 230 px", () => {
    expect(en(1024, 4)).toEqual({ columnas: 4, filas: [4] });
    expect(en(1024, 3)).toEqual({ columnas: 3, filas: [3] });
    // Más de cuatro no entran en una fila aunque haya ancho.
    expect(en(1024, 5)).toEqual({ columnas: 3, filas: [3, 2] });
    // Sin ancho para 4 × 230, vuelve al reparto normal.
    expect(disponerRejilla({ tarjetas: 4, ancho: 900, altoVentana: 600 })).toEqual({ columnas: 2, filas: [2, 2] });
  });

  it("el ancho manda sobre la cantidad: angosto, menos columnas", () => {
    expect(disponerRejilla({ tarjetas: 3, ancho: 600, altoVentana: 900 })).toEqual({ columnas: 2, filas: [2, 1] });
    expect(disponerRejilla({ tarjetas: 3, ancho: 280, altoVentana: 900 })).toEqual({ columnas: 1, filas: [1, 1, 1] });
  });

  it("sin medir todavía, reparte por cantidad", () => {
    expect(disponerRejilla({ tarjetas: 5, ancho: 0, altoVentana: 0 })).toEqual({ columnas: 3, filas: [3, 2] });
    expect(disponerRejilla({ tarjetas: 0, ancho: 1000, altoVentana: 900 })).toEqual({ columnas: 1, filas: [] });
    expect(disponerRejilla({ tarjetas: 1, ancho: 1000, altoVentana: 900 })).toEqual({ columnas: 1, filas: [1] });
  });
});
