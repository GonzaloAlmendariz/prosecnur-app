// Sección nueva desde "Añadir pieza" (capacitación del 2026-12-04). Mata: armar un formulario y que la segunda sección
// quede dentro de la primera porque la pieza elegida era una pregunta de esa sección.
import { describe, expect, it } from "vitest";
import { buildXlsformIndex, indiceParaSeccionNueva } from "./buildIndex";
import type { XlsformEditorWorkbook } from "../types";

const wb: XlsformEditorWorkbook = {
  survey: {
    name: "survey",
    columns: ["type", "name", "label"],
    rows: [
      ["start", "start", ""],
      ["begin_group", "consentimiento", "Consentimiento"],
      ["select_one si_no", "acepta", "¿Acepta?"],
      ["end_group", "", ""],
      ["end", "end", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: [], rows: [] },
};
const { structure } = buildXlsformIndex(wb);

describe("sección nueva desde Añadir pieza", () => {
  it("con una pregunta de una sección elegida, va después de esa sección", () => {
    expect(indiceParaSeccionNueva(structure, { kind: "survey", rowIndex: 2 }, wb.survey)).toBe(4);
  });
  it("con la sección elegida, también va después de ella", () => {
    expect(indiceParaSeccionNueva(structure, { kind: "survey", rowIndex: 1 }, wb.survey)).toBe(4);
  });
  it("con una pieza fuera de secciones, va justo después de ella", () => {
    expect(indiceParaSeccionNueva(structure, { kind: "survey", rowIndex: 0 }, wb.survey)).toBe(1);
  });
});
