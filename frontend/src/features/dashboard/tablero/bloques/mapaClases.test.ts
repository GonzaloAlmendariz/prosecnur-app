import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { AreaDelResultado, TerritorioDelResultado } from "../modelo/tipos";
import { claseDe, clasesDelMapa, esBasePequena, ordenDeLaLista, textoDeClase, tonosDeClases } from "./mapaClases";

const area = (codigo: string, valor: number | null, base: number, chica = false): AreaDelResultado => ({
  codigo,
  etiqueta: codigo,
  ubigeo: codigo,
  valor,
  n: null,
  base,
  estado: valor === null ? "sin_casos" : "publicable",
  base_pequena: chica,
  centro: null,
});
const t = (areas: AreaDelResultado[], cobertura = false): TerritorioDelResultado => ({
  variable: "DIST",
  nivel: "departamento",
  cifra: cobertura ? { tipo: "cobertura" } : { tipo: "codigo", codigo: "1" },
  areas,
  sin_area: [],
});

describe("clases de color del mapa", () => {
  it("un área muy alta no aplana a las demás: las chicas quedan en clases distintas", () => {
    const valores = [0.635, 0.05, 0.043, 0.033, 0.028, 0.023, 0.018, 0.015, 0.013, 0.01, 0.008, 0.005, 0.003];
    const clases = clasesDelMapa(valores);
    expect(clases).toHaveLength(5);
    // Las cifras de menos del 5 % reparten cuatro clases; con un degradado lineal hasta 63.5 % caerían en una sola.
    expect(new Set(valores.filter((v) => v < 0.05).map((v) => claseDe(v, clases))).size).toBeGreaterThanOrEqual(4);
    expect(claseDe(0.635, clases)).toBe(4);
    expect(clases.map((c) => c.tono)).toEqual([1, 2, 3, 4, 5]);
    // Cada clase se rotula con las cifras que reúne, sin cortes inventados.
    expect(clases[0].desde).toBe(0.003);
    expect(clases[4].hasta).toBe(0.635);
  });

  it("con menos cifras distintas que clases, una clase por cifra; sin cifras, ninguna", () => {
    expect(clasesDelMapa([0.2, 0.2, 0.5])).toEqual([
      { desde: 0.2, hasta: 0.2, tono: 1 },
      { desde: 0.5, hasta: 0.5, tono: 5 },
    ]);
    expect(clasesDelMapa([])).toEqual([]);
    expect(tonosDeClases(3)).toEqual([1, 3, 5]);
  });

  it("el rango se escribe con la unidad de la cifra", () => {
    expect(textoDeClase({ desde: 0.003, hasta: 0.008, tono: 1 }, false, false)).toBe(`0.3${E}% a 0.8${E}%`);
    expect(textoDeClase({ desde: 12, hasta: 40, tono: 1 }, true, false)).toBe("12 a 40 casos");
    expect(textoDeClase({ desde: 0.5, hasta: 0.5, tono: 1 }, false, false)).toBe(`50.0${E}%`);
  });
});

describe("orden de la lista del mapa", () => {
  it("un área de base pequeña no encabeza la lista aunque tenga 100 %", () => {
    const areas = [area("a", 0.4, 200), area("uno", 1, 1, true), area("b", 0.6, 120), area("sin", null, 0), area("c", 0.9, 12)];
    const ter = t(areas);
    expect(ordenDeLaLista(areas, "cifra", ter, 30).map((a) => a.codigo)).toEqual(["b", "a", "uno", "c", "sin"]);
    // Con la base bajo el mínimo aunque el motor no la marque, también es base pequeña.
    expect(esBasePequena(areas[4], "cifra", ter, 30)).toBe(true);
    // Con los casos de cada área no hay base pequeña: se ordena por casos.
    expect(esBasePequena(areas[1], "casos", ter, 30)).toBe(false);
  });

  it("en la cobertura ninguna área es de base pequeña", () => {
    const areas = [area("a", 0.02, 3), area("b", 0.6, 400)];
    expect(ordenDeLaLista(areas, "cifra", t(areas, true), 30).map((a) => a.codigo)).toEqual(["b", "a"]);
  });
});
