import { expect, test } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { filtrosDePrueba, opcionesVisiblesEnPrueba } from "../shell/simulador/opcionesFiltradas";
import { buildDiagnostics } from "../parsing/diagnostics";
import { getCell, makeSheet, rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { conservarEnKobo } from "./conservarEnKobo";

function libro(): XlsformEditorWorkbook {
  const survey = makeSheet("survey", ["type", "name", "label", "relevant", "choice_filter"]);
  survey.rows = [
    ["integer", "edad_anios", "Edad", "", ""],
    ["select_one agua", "agua", "Fuente de agua", "${edad_anios} > 17", ""],
    ["select_one agua", "agua_2", "Otra fuente", "${agua} = 'red'", "zona = 'u'"],
  ];
  const choices = makeSheet("choices", ["list_name", "name", "label", "zona"]);
  choices.rows = [["agua", "red", "Red pública", "u"], ["agua", "2", "Pozo", "u"]];
  const settings = makeSheet("settings", ["form_title", "form_id"]);
  settings.rows = [["Hogares", "hogares"]];
  return { survey, choices, settings } as XlsformEditorWorkbook;
}

test("devolver el código de una pregunta cambia también las condiciones que la citan", () => {
  const l = libro();
  expect(conservarEnKobo(l, { clase: "codigo_pregunta", de: "edad", a: "edad_anios" })).toBe(true);
  expect(getCell(l.survey, 0, "name")).toBe("edad");
  expect(getCell(l.survey, 1, "relevant")).toBe("${edad} > 17");
});

test("no se devuelve un código que otra pregunta ya usa", () => {
  expect(conservarEnKobo(libro(), { clase: "codigo_pregunta", de: "agua", a: "edad_anios" })).toBe(false);
});

test("devolver el código de una opción cambia las condiciones que lo citan", () => {
  const l = libro();
  expect(conservarEnKobo(l, { clase: "codigo_opcion", lista: "agua", de: "1", a: "red" })).toBe(true);
  expect(getCell(l.choices, 0, "name")).toBe("1");
  expect(getCell(l.survey, 2, "relevant")).toBe("${agua} = '1'");
});

test("mantener oculta una opción la vuelve a la lista con un filtro en cada pregunta que la usa", () => {
  const l = libro();
  expect(conservarEnKobo(l, { clase: "opcion_quitada", lista: "agua", de: "3", texto: "Río" })).toBe(true);
  expect(rowToRecord(l.choices, 2)).toMatchObject({ list_name: "agua", name: "3", label: "Río", oculta: "1" });
  expect(getCell(l.survey, 1, "choice_filter")).toBe("not(oculta = '1')");
  expect(getCell(l.survey, 2, "choice_filter")).toBe("(zona = 'u') and not(oculta = '1')");
  expect(buildDiagnostics(l, buildXlsformIndex(l)).filter((d) => d.level === "error")).toEqual([]);
  const { structure } = buildXlsformIndex(l);
  const visibles = opcionesVisiblesEnPrueba(filtrosDePrueba(structure, l.choices), l.choices, {});
  expect([...(visibles.get(1) ?? [])]).toEqual(["red", "2"]);
});
