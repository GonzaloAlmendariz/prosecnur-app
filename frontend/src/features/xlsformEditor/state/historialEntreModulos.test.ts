import { describe, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { canUndoEditor, createInitialEditorState, editorReducer } from "./editorReducer";
import { historialAlAbrir, recordarHistorial } from "./historialEntreModulos";

function libro(...enunciados: string[]): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows: enunciados.map((e, i) => ["text", `p${i + 1}`, e]) },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
    settings: { name: "settings", columns: ["form_title"], rows: [["Demo"]] },
    paper: null,
    diagnostico: null,
    surveyMonkeyLogic: null,
  };
}

function editado() {
  const abierto = editorReducer(createInitialEditorState(), { type: "LOAD_FORM", formId: "f1", workbook: libro("Uno", "Dos") });
  return editorReducer(abierto, { type: "SET", workbook: libro("Uno") });
}

describe("historial de un cuestionario al salir de Formularios y volver", () => {
  test("la pregunta eliminada se recupera después de volver", () => {
    recordarHistorial("estudio", "f1", editado().history);
    const { historial, descartado } = historialAlAbrir("estudio", "f1", libro("Uno"));
    const vuelta = editorReducer(createInitialEditorState(), {
      type: "LOAD_FORM", formId: "f1", workbook: libro("Uno"), historial, historialDescartado: descartado,
    });
    expect(canUndoEditor(vuelta)).toBe(true);
    expect(editorReducer(vuelta, { type: "UNDO" }).workbook?.survey.rows).toHaveLength(2);
  });

  test("si el cuestionario cambió por otra vía, el historial se descarta y queda dicho", () => {
    recordarHistorial("estudio", "f1", editado().history);
    expect(historialAlAbrir("estudio", "f1", libro("Otro"))).toEqual({ historial: null, descartado: true });
    const vuelta = editorReducer(createInitialEditorState(), {
      type: "LOAD_FORM", formId: "f1", workbook: libro("Otro"), historialDescartado: true,
    });
    expect(vuelta.historialDescartado).toBe(true);
    // Con la primera edición ya hay algo que deshacer y el aviso sobra.
    expect(editorReducer(vuelta, { type: "SET", workbook: libro("Otro", "Más") }).historialDescartado).toBe(false);
  });

  test("otro proyecto empieza sin historial", () => {
    recordarHistorial("estudio", "f1", editado().history);
    expect(historialAlAbrir("otro", "f1", libro("Uno")).historial).toBeNull();
  });
});
