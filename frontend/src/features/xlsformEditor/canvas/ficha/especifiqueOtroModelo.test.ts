// Mata: una opción "Otro" sin su pregunta para escribirla que la ficha no detecta, un especifique con la condición
// equivocada (igual en una múltiple) o insertado lejos de su pregunta, y uno repetido cuando ya existe.
import { describe, expect, test } from "vitest";
import { buildXlsformIndex } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { agregarEspecifique, opcionOtro, yaTieneEspecifique } from "./especifiqueOtroModelo";

const wb = (tipo = "select_one material"): XlsformEditorWorkbook => ({
  survey: {
    columns: ["type", "name", "label", "relevant"],
    rows: [["begin_group", "viv", "Vivienda", ""], [tipo, "material", "¿Material de las paredes?", ""], ["integer", "cuartos", "¿Cuántos cuartos?", ""], ["end_group", "", "", ""]],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [["material", "1", "Ladrillo"], ["material", "2", "Adobe"], ["material", "96", "Otro material"]] },
  settings: { columns: [], rows: [] },
});

describe("Otro, especifique", () => {
  test("detecta la opción Otro de la lista", () => {
    const w = wb();
    expect(opcionOtro(buildXlsformIndex(w).catalogs, "material")).toEqual({ codigo: "96", etiqueta: "Otro material" });
  });

  test("inserta la pregunta justo debajo, dentro de la sección, con su condición", () => {
    const w = wb();
    const fila = agregarEspecifique(w, 1, { codigo: "96", etiqueta: "Otro material" });
    expect(fila).toBe(2);
    expect(w.survey.rows[2]).toEqual(["text", "material_otro", "Especifique: Otro material", "${material} = '96'"]);
    expect(w.survey.rows[4]![0]).toBe("end_group");
    expect(yaTieneEspecifique(w.survey, "material", "96")).toBe(true);
  });

  test("en una múltiple la condición es que la incluya", () => {
    const w = wb("select_multiple material");
    agregarEspecifique(w, 1, { codigo: "96", etiqueta: "Otro material" });
    expect(w.survey.rows[2]![3]).toBe("selected(${material}, '96')");
  });

  test("con el código ocupado usa el siguiente libre", () => {
    const w = wb();
    w.survey.rows.push(["text", "material_otro", "x", ""]);
    agregarEspecifique(w, 1, { codigo: "96", etiqueta: "Otro material" });
    expect(w.survey.rows[2]![1]).toBe("material_otro_2");
  });
});
