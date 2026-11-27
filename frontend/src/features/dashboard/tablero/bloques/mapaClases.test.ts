import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { AreaDelResultado, TerritorioDelResultado } from "../modelo/tipos";
import { claseDe, clasesDelMapa, colorDeTono, cortesNaturales, esBasePequena, ordenDeLaLista, textoDeClase, tonosDeClases, umbralDeBasePequena } from "./mapaClases";

/** Las clases sin los decimales del rótulo (M11, `clasesVecinas.test.ts`): aquí se mira el corte. */
const clasesDe = (...a: Parameters<typeof clasesDelMapa>) => clasesDelMapa(...a).map((c) => ({ desde: c.desde, hasta: c.hasta, tono: c.tono }));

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
    const clases = clasesDe(valores);
    expect(clases).toHaveLength(5);
    // Las cifras de menos del 5 % reparten cuatro clases; con un degradado lineal hasta 63.5 % caerían en una sola.
    expect(new Set(valores.filter((v) => v < 0.05).map((v) => claseDe(v, clases))).size).toBeGreaterThanOrEqual(4);
    expect(claseDe(0.635, clases)).toBe(4);
    expect(clases.map((c) => c.tono)).toEqual([1, 2, 3, 4, 5]);
    // Cada clase se rotula con las cifras que reúne, sin cortes inventados.
    expect(clases[0].desde).toBe(0.003);
    expect(clases[4].hasta).toBe(0.635);
  });

  it("un área que se despega tiene su propia clase: nunca 33 a 815 casos", () => {
    // Con cuantiles (primera pasada) la última clase reunía 33 y 815: "33 a 815 casos".
    const casos = [815, 33, 25, 18, 12, 9, 6, 4, 2, 1];
    const clases = clasesDe(casos);
    expect(clases.map((c) => textoDeClase(c, true, false))).not.toContain("33 a 815 casos");
    expect(clases[clases.length - 1]).toEqual({ desde: 815, hasta: 815, tono: 5 });
    expect(claseDe(33, clases)).toBeLessThan(claseDe(815, clases));
  });

  it("concentrado: una con más del 60 %, veinte con menos del 5 % y ceros en su clase propia", () => {
    const veinte = Array.from({ length: 20 }, (_, i) => Math.round((0.002 + i * 0.0022) * 1000) / 1000);
    const valores = [0.635, ...veinte, 0, 0, 0];
    const clases = clasesDe(valores);
    // Los ceros van en la clase de tono 0, antes de las demás, y no se mezclan con la más baja.
    expect(clases[0]).toEqual({ desde: 0, hasta: 0, tono: 0 });
    expect(claseDe(0, clases)).toBe(0);
    expect(clases[1].desde).toBeGreaterThan(0);
    expect(textoDeClase(clases[0], true, false)).toBe("Sin casos");
    expect(textoDeClase(clases[0], false, false)).toBe(`0${E}%`);
    expect(textoDeClase(clases[0], false, false, true)).toBe("Sin casos");
    // La que se despega va sola y las veinte bajas reparten las otras cuatro clases.
    expect(clases[clases.length - 1]).toEqual({ desde: 0.635, hasta: 0.635, tono: 5 });
    expect(new Set(veinte.map((v) => claseDe(v, clases))).size).toBe(4);
  });

  it("parejo: cinco clases contiguas que cubren todas las cifras, de la menor a la mayor", () => {
    const valores = [0.159, 0.1613, 0.1637, 0.1684, 0.173, 0.1746];
    const clases = clasesDe(valores);
    expect(clases).toHaveLength(5);
    expect(clases[0].desde).toBe(0.159);
    expect(clases[4].hasta).toBe(0.1746);
    for (let i = 1; i < clases.length; i += 1) expect(clases[i].desde).toBeGreaterThan(clases[i - 1].hasta);
    expect(valores.every((v) => claseDe(v, clases) >= 0)).toBe(true);
  });

  it("con empates, una cifra nunca queda partida entre dos clases", () => {
    const valores = [0.2, 0.2, 0.2, 0.2, 0.21, 0.21, 0.5, 0.5, 0.52, 0.9, 0.9];
    const clases = clasesDe(valores, 3);
    expect(clases).toEqual([
      { desde: 0.2, hasta: 0.21, tono: 1 },
      { desde: 0.5, hasta: 0.52, tono: 3 },
      { desde: 0.9, hasta: 0.9, tono: 5 },
    ]);
    expect(cortesNaturales([1, 2, 10], [1, 1, 1], 2)).toEqual([0, 2]);
  });

  it("el promedio no tiene clase de ceros: un promedio de 0 es una cifra más", () => {
    expect(clasesDe([0, 1.5, 3], 5, false)).toEqual([
      { desde: 0, hasta: 0, tono: 1 },
      { desde: 1.5, hasta: 1.5, tono: 3 },
      { desde: 3, hasta: 3, tono: 5 },
    ]);
  });

  it("con menos cifras distintas que clases, una clase por cifra; sin cifras, ninguna", () => {
    expect(clasesDe([0.2, 0.2, 0.5])).toEqual([
      { desde: 0.2, hasta: 0.2, tono: 1 },
      { desde: 0.5, hasta: 0.5, tono: 5 },
    ]);
    expect(clasesDe([])).toEqual([]);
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

  it("con el orden y el umbral del motor, la lista y la trama son las suyas", () => {
    const conOrden = [
      { ...area("b", 0.6, 120), orden: 2 },
      { ...area("a", 0.4, 300), orden: 1 },
      { ...area("c", 0.9, 12), orden: 3 },
    ];
    // El motor manda: su orden, aunque la cifra diga otra cosa, y su marca de base pequeña con su umbral.
    const ter: TerritorioDelResultado = { ...t(conOrden), umbral: 215 };
    expect(ordenDeLaLista(conOrden, "cifra", ter, 30).map((a) => a.codigo)).toEqual(["a", "b", "c"]);
    expect(esBasePequena(conOrden[2], "cifra", ter, 30)).toBe(false);
    expect(esBasePequena({ ...conOrden[0], base_pequena: true }, "cifra", ter, 30)).toBe(true);
    expect(umbralDeBasePequena(ter, 30)).toBe(215);
    // En modo estricto el umbral llega nulo: ninguna trama y la leyenda usa el mínimo del documento.
    expect(esBasePequena(conOrden[2], "cifra", { ...ter, umbral: null }, 30)).toBe(false);
    expect(umbralDeBasePequena({ ...ter, umbral: null }, 30)).toBe(30);
    // Con los casos de cada área, el orden se hace aquí.
    expect(ordenDeLaLista(conOrden, "casos", ter, 30).map((a) => a.codigo)).toEqual(["a", "b", "c"]);
  });

  it("en la cobertura ninguna área es de base pequeña", () => {
    const areas = [area("a", 0.02, 3), area("b", 0.6, 400)];
    expect(ordenDeLaLista(areas, "cifra", t(areas, true), 30).map((a) => a.codigo)).toEqual(["b", "a"]);
  });
});

describe("tonos del mapa en la rampa del tablero (ítem 20, 2026-11-27)", () => {
  it("las clases parten de --pulso-tablero-seq, no de la celeste de datos", () => {
    for (const n of [1, 2, 3, 4, 5]) {
      expect(colorDeTono(n)).toContain(`--pulso-tablero-seq-${n}`);
      expect(colorDeTono(n)).not.toContain("--pulso-data-seq");
    }
  });
});
