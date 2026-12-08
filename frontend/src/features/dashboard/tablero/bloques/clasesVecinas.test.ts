/**
 * Rótulos de las clases del mapa. La revisión M11 (2026-11-24) sumaba decimales hasta que dos clases vecinas se
 * distinguieran ("40.860 %", "40.864 %"); desde el 2026-12-08 las clases de una cifra son rangos que se tocan con un
 * decimal ("1.0 % a 3.1 %", "3.2 % a 6.0 %") y dos clases cuyos topes se escriben igual se juntan (`enRangosDeCifra`).
 */
import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { claseDe, clasesDelMapa, textoDeClase } from "./mapaClases";

const textos = (valores: number[], maximo = 5, promedio = false) =>
  clasesDelMapa(valores, maximo, !promedio, promedio ? "promedio" : "porcentaje").map((c) => textoDeClase(c, false, promedio));

describe("clases de una cifra: rangos legibles con un decimal", () => {
  it("el mapa de la prueba del 2026-12-08: once áreas, ninguna clase de una sola cifra salvo la primera", () => {
    const valores = [0.492, 0.152, 0.088, 0.06, 0.046, 0.041, 0.031, 0.029, 0.026, 0.025, 0.01];
    const t = textos(valores);
    expect(t).toEqual([`1.0${E}% a 3.1${E}%`, `3.2${E}% a 6.0${E}%`, `6.1${E}% a 8.8${E}%`, `8.9${E}% a 15.2${E}%`, `15.3${E}% a 49.2${E}%`]);
  });

  it("cuatro áreas con dos casi iguales: dos clases, un decimal, sin tercer decimal", () => {
    const valores = [0.27027, 0.4086, 0.40864, 0.44444];
    const clases = clasesDelMapa(valores, 5, true, "porcentaje");
    expect(clases.map((c) => textoDeClase(c, false, false))).toEqual([`27.0${E}%`, `27.1${E}% a 44.4${E}%`]);
    // Ninguna cifra cambia de clase por el rango que se toca.
    expect(valores.map((v) => claseDe(v, clases))).toEqual([0, 1, 1, 1]);
  });

  it("dos clases cuyos topes redondean igual se juntan: nunca dos rótulos iguales", () => {
    const t = textos([0.1518, 0.1523, 0.4, 0.41, 0.6, 0.62, 0.8, 0.81, 0.9, 0.95]);
    expect(new Set(t).size).toBe(t.length);
    for (const x of t) {
      const [a, b] = x.split(" a ");
      if (b !== undefined) expect(a).not.toBe(b);
    }
  });

  it("los promedios, con dos decimales", () => {
    expect(textos([3.121, 3.124, 4, 4.5], 5, true)).toEqual(["3.12", "3.13 a 4.50"]);
  });
});
