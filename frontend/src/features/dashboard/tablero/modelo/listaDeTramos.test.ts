import { describe, expect, it } from "vitest";
import { topTwoBoxDePartida } from "../bloques/topTwoBox";
import { esListaDeTramos } from "./listaDeTramos";
import { coloresDeLista, esListaOrdinalSinPolos, muestrasDePaleta } from "./paletas";

const de = (...rotulos: string[]) => rotulos.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));

// Los mismos casos que `test-graficador-paleta-tramos.R`.
const TRAMOS = [
  de("18 a 29 años", "30 a 44 años", "45 a 59 años", "60 años o más"),
  de("18-24", "25-34", "35 a más"),
  de("Menos de 5 minutos", "De 5 a 14 minutos", "15 minutos o más"),
  de("Menos de un año", "1 a 3 años", "Más de 3 años"),
  de("Hasta S/ 1,025", "De S/ 1,026 a S/ 2,500", "Más de S/ 2,500"),
];
const NO_TRAMOS = [
  de("Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho"),
  de("1 Muy insatisfecho", "2", "3", "4", "5 Muy satisfecho"),
  de("1", "2", "3", "4", "5"),
  de("Lima", "Junín", "Cusco"),
  de("Nada de acuerdo", "Algo de acuerdo", "Muy de acuerdo"),
  de("Ciclo 1", "Ciclo 2", "Ciclo 3"),
  de("Mejor", "Más o menos", "Peor"),
];

describe("esListaDeTramos", () => {
  it.each(TRAMOS.map((l) => [l]))("reconoce tramos: %j", (l) => expect(esListaDeTramos(l)).toBe(true));
  it.each(NO_TRAMOS.map((l) => [l]))("no confunde: %j", (l) => expect(esListaDeTramos(l)).toBe(false));

  it("una lista de tramos que Analítica marca ordinal va en un solo tono y sin Top Two Box", () => {
    const edad = TRAMOS[0];
    expect(esListaOrdinalSinPolos(edad, true)).toBe(true);
    expect(topTwoBoxDePartida(edad)).toBe(false);
    expect(topTwoBoxDePartida(NO_TRAMOS[0])).toBe(true);
    const hex = Object.values(coloresDeLista({}, "edad", edad, true, true)).map((c) => c.hex);
    expect(hex).toEqual(muestrasDePaleta("secuencial", 4).map((c) => c.hex));
  });
});
