// H28 (0.11.3): un cálculo nuevo nace junto al que se está viendo, y uno que lee preguntas de más abajo lo avisa.
import { describe, expect, test } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { XlsformEditorSheet } from "../types";
import { despuesDeAlCrear, reubicacionNecesaria } from "./ubicacionCalculo";

const survey: XlsformEditorSheet = {
  columns: ["type", "name", "label", "calculation"],
  rows: [
    ["integer", "n_miembros", "Personas", ""], // 0
    ["calculate", "total_menores", "", "count(/data/miembros[edad_m < 18])"], // 1
    ["begin_repeat", "miembros", "Miembros", ""], // 2
    ["text", "nombre_m", "Nombre", ""], // 3
    ["calculate", "doble", "", "${edad_m} * 2"], // 4
    ["integer", "edad_m", "Edad", ""], // 5
    ["end_repeat", "", "", ""], // 6
    ["integer", "mujeres", "Mujeres", ""], // 7
    ["calculate", "bien", "", "${n_miembros} - ${mujeres}"], // 8
  ],
} as XlsformEditorSheet;
const structure = parseBuilderStructure(survey);
const nodo = (name: string) => structure.outline.find((n) => n.name === name)!;

describe("al crear", () => {
  test("después del cálculo en foco; sin ninguno, al final", () => {
    expect(despuesDeAlCrear(nodo("doble"))).toBe(4);
    expect(despuesDeAlCrear(null)).toBeNull();
  });
});

describe("al guardar la fórmula", () => {
  test("bien ubicado: no se mueve", () => {
    expect(reubicacionNecesaria(nodo("bien"), ["n_miembros", "mujeres"], structure)).toBeNull();
  });
  test("lee una pregunta de más abajo en su misma repetición: va después de ella", () => {
    expect(reubicacionNecesaria(nodo("doble"), ["edad_m"], structure)).toMatchObject({ despuesDeFila: 5, trasRepeticion: false });
  });
  test("lee una repetición que no lo contiene: va después del final de la repetición", () => {
    const r = reubicacionNecesaria(nodo("total_menores"), ["edad_m"], structure);
    expect(r).toMatchObject({ despuesDeFila: 6, trasRepeticion: true });
    expect(r?.pregunta.name).toBe("edad_m");
  });
});
