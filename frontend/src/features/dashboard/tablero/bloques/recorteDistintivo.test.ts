import { describe, expect, it } from "vitest";
import { filasQueCoinciden, recortePorElMedio, recortesDistintos } from "./recorteDistintivo";

const A = "Las personas refugiadas suelen huir de su país debido a la violencia";
const B = "Las personas refugiadas pueden hacer una contribución positiva a la sociedad de acogida";
const C = "La mayoría de las personas que llegan como refugiadas vienen buscando protección";

/** Caben `max` caracteres. */
const cabeHasta = (max: number) => (_i: number, texto: string) => texto.length <= max;

describe("rótulos de fila que se recortan igual", () => {
  it("no toca las filas cuyo recorte ya las distingue", () => {
    const enteros = [A, C];
    const puestos = ["Las personas refugiadas suelen…", "La mayoría de las personas…"];
    expect(filasQueCoinciden(enteros, puestos)).toEqual([]);
    expect(recortesDistintos(enteros, puestos, cabeHasta(30))).toEqual(puestos);
  });

  it("no cuenta como coincidencia dos filas con el mismo enunciado", () => {
    expect(filasQueCoinciden([A, A], ["Las personas…", "Las personas…"])).toEqual([]);
  });

  it("recorta por el medio las filas que coincidían, con textos distintos y dentro de la caja", () => {
    const enteros = [A, B, C];
    const puestos = ["Las personas refugiadas…", "Las personas refugiadas…", "La mayoría de las…"];
    expect(filasQueCoinciden(enteros, puestos)).toEqual([0, 1]);
    const nuevos = recortesDistintos(enteros, puestos, cabeHasta(40));
    expect(nuevos[0]).not.toBe(nuevos[1]);
    expect(nuevos[2]).toBe(puestos[2]);
    for (const t of nuevos.slice(0, 2)) expect(t.length).toBeLessThanOrEqual(40);
    expect(nuevos[0].endsWith("violencia")).toBe(true);
    expect(nuevos[1].endsWith("sociedad de acogida")).toBe(false);
  });

  it("si una sola palabra de cola no distingue, suma palabras hasta distinguir", () => {
    const x = "Opinión sobre el trabajo de la municipalidad en el distrito de Lima";
    const y = "Opinión sobre el trabajo de la municipalidad en la región de Lima";
    const nuevos = recortesDistintos([x, y], ["Opinión sobre el…", "Opinión sobre el…"], cabeHasta(40));
    expect(nuevos[0]).not.toBe(nuevos[1]);
    expect(nuevos[0].endsWith("distrito de Lima")).toBe(true);
    expect(nuevos[1].endsWith("región de Lima")).toBe(true);
  });

  it("arma el recorte por el medio con los puntos entre la cabeza y la cola", () => {
    expect(recortePorElMedio(["Las", "personas", "huyen", "de", "su", "país"], 2, 1)).toBe("Las personas… país");
  });
});

it("una fila repetida (tabla partida en dos bloques) no impide distinguir las demás", () => {
  const enteros = ["¿Cuánta confianza tiene usted en la policía?", "¿Cuánta confianza tiene usted en el juzgado?", "¿Cuánta confianza tiene usted en la policía?", "¿Cuánta confianza tiene usted en el juzgado?"];
  const puestos = enteros.map(() => "¿Cuánta confianza…");
  const out = recortesDistintos(enteros, puestos, (_i, t) => t.length <= 30);
  expect(out[0]).not.toBe(out[1]);
  expect(out[0]).toBe(out[2]);
});
