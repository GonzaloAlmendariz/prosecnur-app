import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { aplicarEnCopia, cambiosDe, copiasSinElCambio, otrasConLaLista, preguntasDe, vinculosDe } from "./modeloCompartidas";

const libro = (survey: string[][], choices: string[][]): XlsformEditorWorkbook => ({
  survey: { name: "survey", columns: ["type", "name", "label"], rows: survey },
  choices: { name: "choices", columns: ["list_name", "name", "label", "zona"], rows: choices },
  settings: { name: "settings", columns: ["form_id"], rows: [["x"]] },
} as unknown as XlsformEditorWorkbook);

const SI_NO = (l: string) => [[l, "1", "Sí", ""], [l, "2", "No", ""]];
const estudiantes = () => libro([["select_one sn", "p1", "¿Trabaja?"], ["integer", "p2", "Edad"], ["text", "o1", "Especifique"], ["text", "o2", "Especifique"]], SI_NO("sn"));
const docentes = () => libro([["select_one l3", "q9", "¿Trabaja?"], ["integer", "p1", "Años de servicio"], ["text", "o1", "Especifique"], ["select_one l3", "q10", "¿Estudia?"]], SI_NO("l3").map((f) => [...f.slice(0, 3), "n"]));
const hermanos = (w = docentes()) => new Map([["d", preguntasDe(w)]]);

describe("preguntas compartidas", () => {
  it("reconoce la misma pregunta por texto y escala, no por código ni por textos repetidos", () => {
    const v = vinculosDe(preguntasDe(estudiantes()), hermanos());
    expect([...v.keys()]).toEqual(["p1"]);
    expect(v.get("p1")!.copias).toEqual([{ formId: "d", codigo: "q9" }]);
  });

  it("al cambiar el texto señala la copia que quedó con el anterior, y al deshacer deja de señalarla", () => {
    const vinculo = vinculosDe(preguntasDe(estudiantes()), hermanos()).get("p1")!;
    const cambiado = estudiantes();
    cambiado.survey.rows[0]![2] = "¿Trabaja actualmente?";
    const ahora = preguntasDe(cambiado).get("p1")!;
    expect(copiasSinElCambio(vinculo, ahora, hermanos())).toHaveLength(1);
    expect(copiasSinElCambio(vinculo, preguntasDe(estudiantes()).get("p1"), hermanos())).toHaveLength(0);
    // Si la copia ya se cambió por su cuenta, no se ofrece reemplazarla.
    const otra = docentes();
    otra.survey.rows[0]![2] = "¿Tiene empleo?";
    expect(copiasSinElCambio(vinculo, ahora, hermanos(otra))).toHaveLength(0);
  });

  it("lleva texto y opciones con el nombre de lista del otro cuestionario, y conserva sus columnas propias", () => {
    const cambiado = estudiantes();
    cambiado.survey.rows[0]![2] = "¿Trabaja actualmente?";
    cambiado.choices.rows = [["sn", "1", "Sí, a tiempo completo", ""], ["sn", "3", "A veces", ""], ["sn", "2", "No", ""]];
    const ahora = preguntasDe(cambiado).get("p1")!;
    const salida = aplicarEnCopia(docentes(), "q9", cambiado, ahora, true)!;
    expect(salida.survey.rows[0]).toEqual(["select_one l3", "q9", "¿Trabaja actualmente?"]);
    expect(salida.choices.rows).toEqual([["l3", "1", "Sí, a tiempo completo", "n"], ["l3", "3", "A veces", ""], ["l3", "2", "No", "n"]]);
    expect(aplicarEnCopia(docentes(), "q9", cambiado, ahora, false)!.choices.rows).toEqual(docentes().choices.rows);
    expect(otrasConLaLista(preguntasDe(docentes()), "q9")).toBe(1);
  });

  it("describe el antes y el después, también si solo cambia el orden", () => {
    const antes = preguntasDe(estudiantes()).get("p1")!;
    const c = cambiosDe(antes, { ...antes, opciones: [antes.opciones[0]!, { codigo: "3", etiqueta: "A veces" }] });
    expect(c).toEqual({ texto: null, opciones: [{ antes: "", ahora: "A veces (3)" }, { antes: "No (2)", ahora: "" }] });
    expect(cambiosDe(antes, { ...antes, opciones: [...antes.opciones].reverse() }).opciones).toEqual([{ antes: "Sí, No", ahora: "No, Sí" }]);
  });
});
