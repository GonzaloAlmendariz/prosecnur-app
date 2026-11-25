/**
 * Pulido de la tanda 6 (tanda 7): el eje de las líneas va de 0 al techo con tres marcas, como el prototipo (`R.techo`,
 * `marcoLineas`); los mapas en paneles ponen el Total más chico a la izquierda y rotulan cada área con su nombre y su
 * cifra cuando caben (`mapaPaneles`, `unMapa`).
 */
import { describe, expect, it } from "vitest";
import { ejeComun } from "./LineasPorGrupo";
import { cabeElNombre, letraDelMapa, rejillaDeMapas } from "./MapasPorGrupo";

const serie = (valores: number[]) => ({ clave: "s", nombre: "s", celdas: valores.map((valor) => ({ codigo: "1", etiqueta: "x", segmento_codigo: null, segmento_etiqueta: null, valor, n: 1, denominador: 10, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null })) });

describe("eje de las líneas comparadas", () => {
  it("un porcentaje va de 0 al techo, con tres marcas (0, 40 y 80 % con cifras hasta 73.7 %)", () => {
    expect(ejeComun([serie([0.485, 0.737]), serie([0.459, 0.523])], { tipo: "proporcion", min: 0, max: 1 })).toEqual({ lo: 0, hi: 0.8, marcas: [0, 0.4, 0.8] });
  });
  it("un promedio, la escala entera", () => {
    expect(ejeComun([serie([3.2, 3.6])], { tipo: "promedio", min: 1, max: 5 })).toEqual({ lo: 1, hi: 5, marcas: [1, 3, 5] });
  });
});

describe("mapas en paneles", () => {
  it("el Total toma menos ancho que un grupo; con 4 grupos, 2 x 2", () => {
    expect(rejillaDeMapas(2, 1136)).toEqual({ total: 240 / 1136, columnas: 2, filas: 1 });
    expect(rejillaDeMapas(3, 1136)).toMatchObject({ columnas: 3, filas: 1 });
    expect(rejillaDeMapas(4, 1136)).toMatchObject({ columnas: 2, filas: 2 });
    expect(rejillaDeMapas(2, 1136).total).toBeLessThan((1 - rejillaDeMapas(2, 1136).total) / 2);
  });
  it("la letra crece con el mapa entre sus topes; el nombre va si cabe en su área", () => {
    expect(letraDelMapa(200)).toEqual({ cifra: 14, nombre: 14 });
    expect(letraDelMapa(1000)).toEqual({ cifra: 22, nombre: 17 });
    expect(cabeElNombre("Villa Aurora", { w: 160, h: 120 }, { cifra: 24, nombre: 19 })).toBe(true);
    expect(cabeElNombre("Villa Aurora", { w: 60, h: 120 }, { cifra: 24, nombre: 19 })).toBe(false);
    expect(cabeElNombre("Villa Aurora", { w: 160, h: 40 }, { cifra: 24, nombre: 19 })).toBe(false);
  });
});
