// Cuántas veces se repite, en corto, para la Estructura y el Mapa (C8). Mata: la repetición anidada que no dice de qué
// depende su número de vueltas fuera de su ficha.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { listaLogica } from "../../canvas-graph/listaLogicaModel";
import { resumenDeVueltas } from "./resumenVueltas";

const estructura = parseBuilderStructure({
  columns: ["type", "name", "label", "calculation", "repeat_count"],
  rows: [
    ["integer", "n", "Número de miembros", "", ""],
    ["select_multiple s", "servicios", "Servicios", "", ""],
    ["calculate", "opciones_programas", "", "'a b'", ""],
    ["begin_repeat", "miembros", "Miembro", "", "${n}"],
    ["begin_repeat", "episodios", "Episodio", "", "3"],
    ["text", "x", "X", "", ""],
    ["end_repeat", "episodios", "", "", ""],
    ["end_repeat", "miembros", "", "", ""],
  ],
});

describe("resumen de vueltas", () => {
  it("un listado filtrado (solo las filas que cumplen) se nombra por el listado, no por el cálculo de filas", () => {
    const filtrada = parseBuilderStructure({
      columns: ["type", "name", "label", "calculation", "repeat_count"],
      rows: [
        ["begin_repeat", "personas", "Personas del hogar", "", ""],
        ["integer", "edad", "Edad", "", ""],
        ["calculate", "por_fila", "", "if(${edad} >= 18, position(..), '')", ""],
        ["end_repeat", "personas", "", "", ""],
        ["calculate", "por_filas", "", "normalize-space(join(' ', ${por_fila}))", ""],
        ["begin_repeat", "por", "Preguntas por persona", "", "count-selected(${por_filas})"],
        ["text", "y", "Y", "", ""],
        ["end_repeat", "por", "", "", ""],
      ],
    });
    expect(resumenDeVueltas("count-selected(${por_filas})", filtrada)).toBe(`por cada fila de "Personas del hogar" que cumple una condición`);
  });

  it("dice cada forma de contar", () => {
    expect(resumenDeVueltas("", estructura)).toBe("");
    expect(resumenDeVueltas("1", estructura)).toBe("1 vez");
    expect(resumenDeVueltas("3", estructura)).toBe("3 veces");
    expect(resumenDeVueltas("${n}", estructura)).toBe(`según "Número de miembros"`);
    expect(resumenDeVueltas("count-selected(${servicios})", estructura)).toBe(`por cada opción marcada en "Servicios"`);
    expect(resumenDeVueltas("count(${miembros})", estructura)).toBe(`por cada fila de "Miembro"`);
    expect(resumenDeVueltas("count-selected(${opciones_programas})", estructura)).toBe("por cada opción de la lista programas");
    expect(resumenDeVueltas("${n} + 1", estructura)).toBe("según una fórmula");
  });

  it("la lista de lógica lo dice en cada repetición, también la anidada", () => {
    const secs = listaLogica(estructura).secciones.filter((s) => s.esRepeticion);
    expect(secs.map((s) => s.vueltas)).toEqual([`según "Número de miembros"`, "3 veces"]);
  });
});
