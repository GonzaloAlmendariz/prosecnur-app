// Ranking escrito fila por fila, como la Encuesta de medios de la DCI. Mata: un bloque que no se reconoce y queda en
// veinte filas sueltas, y su contrario, agrupar un bloque que tiene algo distinto (se mostraría una pregunta que no
// es la que está escrita).
import { describe, expect, it } from "vitest";
import { leerRankingsExpandidos } from "./rankingExpandido";
import { filasDci, wbDci as wb } from "./rankingExpandido.fixture";

describe("ranking ya expandido", () => {
  it("reconoce el bloque de la DCI como una pregunta de ranking", () => {
    const [r] = leerRankingsExpandidos(wb());
    expect(r).toMatchObject({ nombre: "p2", fila: 1, lista: "medios", listaLugares: "lugares3", lugares: 3, ordenables: ["1", "2", "88"], puestos: ["p2_1ra", "p2_2da"] });
    // Todas las filas del bloque menos la selección, y nada de lo que sigue (p3).
    expect(r!.filasTecnicas).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(r!.filasLugar).toEqual([6, 7, 8]);
  });

  it("un lugar con otra lista no se agrupa: se queda suelto como hoy", () => {
    const rows = filasDci();
    rows[7]![0] = "select_one otros";
    expect(leerRankingsExpandidos(wb(rows))).toEqual([]);
  });

  it("una fila ajena dentro de la grilla no se agrupa", () => {
    const rows = filasDci();
    rows.splice(7, 0, ["text", "intrusa", "Otra cosa", "", "", "", ""]);
    expect(leerRankingsExpandidos(wb(rows))).toEqual([]);
  });

  it("una fila ajena después de la grilla corta el bloque ahí, como en el motor", () => {
    const rows = filasDci();
    rows.splice(10, 0, ["text", "intrusa", "Otra cosa", "", "", "", ""]);
    expect(leerRankingsExpandidos(wb(rows))[0]!.filasTecnicas).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
