/** Fila de cifras pareja: nunca tres arriba y una sola abajo (pendiente de los recorridos). */
import { describe, expect, it } from "vitest";
import { altoDeCifrasEnUnaColumna, cifrasFuera, cifrasQueCaben, columnasDeLaFila, columnasEnLaFila } from "./columnasDeLaFila";

const filas = (n: number, cabe: number) => {
  const c = columnasDeLaFila(n, cabe);
  return Array.from({ length: Math.ceil(n / c) }, (_, i) => Math.min(c, n - i * c));
};

describe("columnasDeLaFila", () => {
  it("todas en una fila si caben", () => {
    expect(filas(4, 4)).toEqual([4]);
    expect(filas(6, 7)).toEqual([6]);
  });
  it("cuatro que no caben: 2 y 2, nunca 3 y 1", () => {
    expect(filas(4, 3)).toEqual([2, 2]);
    expect(filas(4, 2)).toEqual([2, 2]);
  });
  it("cinco: 3 y 2; seis: 3 y 3; siete: 4 y 3", () => {
    expect(filas(5, 4)).toEqual([3, 2]);
    expect(filas(5, 3)).toEqual([3, 2]);
    expect(filas(6, 5)).toEqual([3, 3]);
    expect(filas(7, 6)).toEqual([4, 3]);
  });
  it("ninguna sola colgando: si no hay reparto parejo, una por fila", () => {
    for (let n = 2; n <= 8; n++) {
      for (let cabe = 1; cabe <= 9; cabe++) {
        const f = filas(n, cabe);
        if (f.length > 1) expect(f[f.length - 1]).toBeGreaterThan(1 === f[0] ? 0 : 1);
      }
    }
    expect(filas(3, 2)).toEqual([1, 1, 1]);
  });
  it("cuántas caben con su ancho mínimo", () => {
    expect(cifrasQueCaben(527)).toBe(3);
    expect(cifrasQueCaben(528)).toBe(4);
    expect(cifrasQueCaben(40)).toBe(1);
  });
});

describe("fila apretada", () => {
  it("tres cifras en un teléfono van una debajo de otra si la celda las deja ver, con el rótulo entero", () => {
    expect(columnasEnLaFila(3, 342)).toEqual({ columnas: 1, compacta: false });
    expect(columnasEnLaFila(3, 342, 3)).toEqual({ columnas: 1, compacta: false });
  });
  it("si una por fila no cabe en la celda, van en una fila apretada", () => {
    expect(columnasEnLaFila(3, 342, 1)).toEqual({ columnas: 3, compacta: true });
    expect(columnasEnLaFila(2, 220, 1)).toEqual({ columnas: 2, compacta: true });
  });
  it("en una columna la página da a la fila el alto de sus cifras apiladas", () => {
    expect(altoDeCifrasEnUnaColumna(1)).toBe(4);
    expect(altoDeCifrasEnUnaColumna(3)).toBe(8);
    // Seis van de dos en dos: tres filas.
    expect(altoDeCifrasEnUnaColumna(6)).toBe(8);
  });
  it("con ancho de sobra no se aprieta, y donde no entran a 100 px sigue una por fila", () => {
    expect(columnasEnLaFila(3, 600)).toEqual({ columnas: 3, compacta: false });
    expect(columnasEnLaFila(3, 250)).toEqual({ columnas: 1, compacta: false });
    expect(columnasEnLaFila(4, 342)).toEqual({ columnas: 2, compacta: false });
  });
});

describe("fila que la celda recorta", () => {
  it("seis cifras en un bloque de una sola fila visible van todas en una fila apretada", () => {
    expect(columnasEnLaFila(6, 640, 1)).toEqual({ columnas: 6, compacta: true });
    expect(columnasEnLaFila(6, 640)).toEqual({ columnas: 3, compacta: false });
  });
  it("si ni apretadas entran, las de abajo salen enteras y se cuentan", () => {
    expect(columnasEnLaFila(6, 400, 1)).toEqual({ columnas: 3, compacta: false });
    expect(cifrasFuera(6, 3, 1)).toBe(3);
    expect(cifrasFuera(6, 3, 2)).toBe(0);
    expect(cifrasFuera(6, 6, Infinity)).toBe(0);
  });
});
