/**
 * Rótulos de las clases del mapa (revisión metodológica del 2026-11-24, M11): dos clases vecinas no se rotulan igual al
 * redondear ("15.2 %" y "15.2 %"); se suma un decimal a todas hasta que se distingan.
 */
import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { clasesDelMapa, textoDeClase } from "./mapaClases";

describe("M11: clases vecinas con el mismo rótulo", () => {
  it("dos cifras que redondean igual con un decimal llevan dos", () => {
    const clases = clasesDelMapa([0.1518, 0.1523, 0.4]);
    const textos = clases.map((c) => textoDeClase(c, false, false));
    expect(new Set(textos).size).toBe(textos.length);
    expect(textos).toEqual([`15.18${E}%`, `15.23${E}%`, `40.00${E}%`]);
  });

  it("un rango cuyos extremos redondean igual también", () => {
    const clases = clasesDelMapa([0.1518, 0.1523, 0.4, 0.41, 0.6, 0.62, 0.8, 0.81, 0.9, 0.95], 5);
    for (const c of clases) {
      const t = textoDeClase(c, false, false);
      const [a, b] = t.split(" a ");
      if (b !== undefined) expect(a).not.toBe(b);
    }
  });

  it("los promedios, igual, desde dos decimales", () => {
    const clases = clasesDelMapa([3.121, 3.124, 4], 5, false);
    const textos = clases.map((c) => textoDeClase(c, false, true));
    expect(new Set(textos).size).toBe(textos.length);
  });

  it("sin coincidencias, los decimales de siempre", () => {
    expect(clasesDelMapa([0.1, 0.5, 0.9]).map((c) => textoDeClase(c, false, false))).toEqual([`10.0${E}%`, `50.0${E}%`, `90.0${E}%`]);
  });

  it("un tramo cuyos extremos se escriben igual con un decimal lleva una sola cifra", () => {
    const clases = clasesDelMapa([0.3235, 0.3237, 0.3236, 0.5, 0.52, 0.9], 3);
    const tramo = clases.find((c) => c.desde === 0.3235 && c.hasta === 0.3237);
    expect(tramo).toBeDefined();
    expect(textoDeClase(tramo!, false, false)).toBe(`32.4${E}%`);
  });
});
