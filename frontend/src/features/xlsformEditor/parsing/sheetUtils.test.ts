import { describe, expect, it, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { SURVEY_COLUMNS_WITH_VAR_REFS, cloneWorkbook, deleteColumn, findVarReferences, insertRecord, replaceVarReferences, rowToRecord, setCell } from "./sheetUtils";

function workbookWithEmptyRLogic(): XlsformEditorWorkbook {
  return {
    survey: {
      name: "survey",
      columns: ["type", "name", "label"],
      rows: [["text", "p1", "Pregunta"]],
    },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label"],
      rows: [],
    },
    settings: {
      name: "settings",
      columns: ["form_title", "form_id"],
      rows: [["Demo", "demo"]],
    },
    paper: null,
    diagnostico: null,
    // jsonlite serializa algunas listas vacias de R como `{}`. El editor
    // debe poder clonar ese estado sin caer antes de normalizarlo.
    surveyMonkeyLogic: {} as never,
  };
}

describe("cloneWorkbook", () => {
  test("tolera surveyMonkeyLogic vacio serializado como objeto", () => {
    const cloned = cloneWorkbook(workbookWithEmptyRLogic());

    expect(cloned.surveyMonkeyLogic?.advanced_rules).toEqual([]);
    expect(cloned.surveyMonkeyLogic?.visual_rules).toEqual([]);
    expect(cloned.surveyMonkeyLogic?.choice_order_overrides).toEqual({});
    expect(cloned.surveyMonkeyLogic?.choice_code_maps).toEqual([]);
  });
});

describe("deleteColumn", () => {
  test("quita la columna y su valor en cada fila, sin tocar las demás", () => {
    const hoja = { name: "survey", columns: ["type", "name", "extra", "label"], rows: [["text", "p1", "x", "A"], ["text", "p2", "", "B"]] };
    expect(deleteColumn(hoja, "extra")).toBe(true);
    expect(hoja.columns).toEqual(["type", "name", "label"]);
    expect(hoja.rows).toEqual([["text", "p1", "A"], ["text", "p2", "B"]]);
  });

  test("una columna que la hoja no tiene no cambia nada", () => {
    const hoja = { name: "survey", columns: ["type", "name"], rows: [["text", "p1"]] };
    expect(deleteColumn(hoja, "otra")).toBe(false);
    expect(hoja.rows).toEqual([["text", "p1"]]);
  });
});

describe("renombrar actualiza las referencias en todas las columnas que pueden citar", () => {
  it("columnas por idioma, la semilla del orden al azar y la aparición", () => {
    const sheet = {
      columns: ["type", "name", "label::Español (es)", "hint::English (en)", "constraint_message::Español (es)", "parameters", "appearance"],
      rows: [
        ["integer", "semilla", "Semilla", "", "", "", ""],
        ["select_one x", "p2", "¿Y ${semilla}?", "About ${semilla}", "Mayor que ${semilla}", "randomize=true seed=${semilla}", "search('lista', 'matches', 'k', ${semilla})"],
      ],
    };
    const cambiadas = replaceVarReferences(sheet, "semilla", "seed_orden", [...SURVEY_COLUMNS_WITH_VAR_REFS]);
    expect(cambiadas).toBe(5);
    expect(sheet.rows[1]!.join("|")).not.toContain("${semilla}");
    expect(findVarReferences(sheet, "seed_orden", SURVEY_COLUMNS_WITH_VAR_REFS)).toHaveLength(5);
  });
});

describe("formulario con el texto solo en columnas por idioma", () => {
  const hoja = () => ({
    name: "survey",
    columns: ["type", "name", "label::English (en)", "label::Español (es)"],
    rows: [["text", "p1", "Name", "Nombre"]],
  });
  it("editar el enunciado escribe en la columna del español, sin crear una columna label aparte", () => {
    const sheet = hoja();
    setCell(sheet, 0, "label", "Nombre completo");
    expect(sheet.columns).not.toContain("label");
    expect(rowToRecord(sheet, 0).label).toBe("Nombre completo");
    expect(sheet.rows[0]).toEqual(["text", "p1", "Name", "Nombre completo"]);
  });
  it("una fila insertada desde un registro leído no duplica el texto en una columna label", () => {
    const sheet = hoja();
    insertRecord(sheet, 1, rowToRecord(sheet, 0));
    expect(sheet.columns).not.toContain("label");
    expect(sheet.rows[1]).toEqual(["text", "p1", "Name", "Nombre"]);
  });
});
