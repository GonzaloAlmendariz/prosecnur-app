/**
 * Geometría de los puntos y la lista, portada del prototipo (`dibujo-barras.js` y `dibujo-comun.js`): el techo del eje,
 * sus marcas, la forma de cada grupo, el hilo y el desvío de los puntos que se pisan.
 */
import { describe, expect, it } from "vitest";
import { desviosDePuntos, formaDeGrupo, hiloDe, marcasDelRango, posicionEnRango, rangoDeLista, techoDelEje } from "./puntos";

describe("eje de los puntos", () => {
  it("va de 0 al múltiplo de 10 que deja aire sobre la mayor cifra (`R.techo`)", () => {
    expect(techoDelEje([0.342, 0.473])).toEqual([0, 0.5]);
    expect(techoDelEje([0.386])).toEqual([0, 0.4]);
    // 39.6 + 1 = 40.6: el techo sube a 50.
    expect(techoDelEje([0.396])).toEqual([0, 0.5]);
    expect(techoDelEje([0.99])).toEqual([0, 1]);
    expect(techoDelEje([])).toEqual([0, 0.1]);
  });
  it("tres marcas en los puntos y cinco en una lista de promedios", () => {
    expect(marcasDelRango([0, 0.5], 3)).toEqual([0, 0.25, 0.5]);
    expect(marcasDelRango([1, 5], 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it("una lista de promedios usa la escala entera; una de porcentajes, de 0 a 100 %", () => {
    expect(rangoDeLista({ tipo: "promedio", min: 1, max: 5 })).toEqual([1, 5]);
    expect(rangoDeLista({ tipo: "proporcion", min: 0, max: 1 })).toEqual([0, 1]);
    expect(posicionEnRango(3.57, [1, 5])).toBeCloseTo(0.6425);
    expect(posicionEnRango(9, [1, 5])).toBe(1);
  });
});

describe("marcas de los grupos", () => {
  it("círculo, cuadrado, triángulo, rombo y anillo, en ese orden", () => {
    expect([0, 1, 2, 3, 4, 5].map(formaDeGrupo)).toEqual(["circulo", "cuadrado", "triangulo", "rombo", "anillo", "circulo"]);
  });
  it("el hilo va del menor al mayor; con menos de dos puntos no hay hilo", () => {
    expect(hiloDe([0.4, null, 0.1, 0.3])).toEqual({ desde: 0.1, hasta: 0.4 });
    expect(hiloDe([0.4, null])).toBeNull();
  });
  it("los que se pisan se apartan, alternados, en la medida en que se pisan; los sueltos no", () => {
    // Radio 0.02: 0.30 y 0.31 se pisan (distancia 0.01 < 0.04), 0.80 está suelto.
    const d = desviosDePuntos([0.31, 0.8, 0.3], 0.02);
    expect(d[2]).toBe(-1);
    expect(d[0]).toBe(1);
    expect(d[1]).toBe(0);
    // A medio pisar: distancia 0.03 deja 0.01 de solape sobre un radio de 0.02, la mitad.
    const medio = desviosDePuntos([0.3, 0.33], 0.02);
    expect(medio[0]).toBeCloseTo(-0.5);
    expect(medio[1]).toBeCloseTo(0.5);
    expect(desviosDePuntos([null, 0.3], 0.02)).toEqual([0, 0]);
  });
});
