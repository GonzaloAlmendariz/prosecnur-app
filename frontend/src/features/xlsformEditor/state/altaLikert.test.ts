// Escala Likert en el menú de alta (pedido de Gonzalo, 2026-12-08): nace como selección única con apariencia
// `likert` y la escala de acuerdo del banco, reusada si el formulario ya la tiene.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { rowToRecord } from "../parsing/sheetUtils";
import { ALTA_LIKERT, insertarEn } from "./accionesConstructor";
import type { XlsformEditorWorkbook } from "../types";

const base = (): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label"], rows: [["integer", "edad", "Edad"]] },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: [], rows: [] },
});

describe("alta de Escala Likert", () => {
  it("crea la pregunta con apariencia likert y la lista de acuerdo", () => {
    const wb = base();
    const r = insertarEn(wb, parseBuilderStructure(wb.survey), { despuesDeFila: 0, seccionFila: null }, ALTA_LIKERT);
    const fila = rowToRecord(wb.survey, r.rowIndex);
    expect(fila.type).toBe("select_one acuerdo");
    expect(fila.appearance).toBe("likert");
    expect(wb.choices.rows.filter((x) => x[0] === "acuerdo")).toHaveLength(5);
  });
  it("una segunda escala reusa la misma lista", () => {
    const wb = base();
    insertarEn(wb, parseBuilderStructure(wb.survey), { despuesDeFila: 0, seccionFila: null }, ALTA_LIKERT);
    const r = insertarEn(wb, parseBuilderStructure(wb.survey), { despuesDeFila: 1, seccionFila: null }, ALTA_LIKERT);
    expect(rowToRecord(wb.survey, r.rowIndex).type).toBe("select_one acuerdo");
    expect(wb.choices.rows).toHaveLength(5);
  });
});
