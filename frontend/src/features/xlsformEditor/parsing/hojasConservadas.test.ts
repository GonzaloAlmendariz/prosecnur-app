// external_choices y entities se conservan tal cual en el editor (2026-12-02): antes cada copia del libro y cada
// lectura del borrador o del servidor las descartaba.
import { describe, expect, it } from "vitest";
import { normalizePersistedXlsformWorkbook } from "../../../api/multiIntegrado";
import type { XlsformEditorWorkbook } from "../types";
import { cloneWorkbook } from "./sheetUtils";

const libro: XlsformEditorWorkbook = {
  survey: { name: "survey", columns: ["type", "name", "label"], rows: [["select_one_from_file distritos.csv", "distrito", "Distrito"]] },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: ["form_title"], rows: [["Demo"]] },
  external_choices: { name: "external_choices", columns: ["list_name", "name", "label", "provincia"], rows: [["distritos", "150101", "Lima", "1501"]] },
  entities: { name: "entities", columns: ["list_name", "label"], rows: [["hogares", "concat(${jefe})"]] },
};

describe("hojas conservadas", () => {
  it("la copia del libro las conserva", () => {
    const c = cloneWorkbook(libro);
    expect(c.external_choices).toEqual(libro.external_choices);
    expect(c.entities).toEqual(libro.entities);
    expect(c.external_choices).not.toBe(libro.external_choices);
  });
  it("leer el libro del servidor las conserva; sin ellas, no aparecen", () => {
    const n = normalizePersistedXlsformWorkbook(JSON.parse(JSON.stringify(libro)));
    expect(n?.external_choices?.rows).toEqual([["distritos", "150101", "Lima", "1501"]]);
    expect(n?.entities?.columns).toEqual(["list_name", "label"]);
    const { external_choices: _e, entities: _n, ...sin } = libro;
    expect(normalizePersistedXlsformWorkbook(JSON.parse(JSON.stringify(sin)))).not.toHaveProperty("external_choices");
  });
});

describe("otras hojas del cliente", () => {
  const conOtras: XlsformEditorWorkbook = {
    ...libro,
    otras_hojas: [{ name: "Instrucciones", columns: ["Paso", "Detalle"], rows: [["1", "Leer la cédula"]] }],
  };
  it("la copia del libro y la lectura del servidor las conservan con su nombre", () => {
    expect(cloneWorkbook(conOtras).otras_hojas).toEqual(conOtras.otras_hojas);
    const n = normalizePersistedXlsformWorkbook(JSON.parse(JSON.stringify(conOtras)));
    expect(n?.otras_hojas).toEqual([{ name: "Instrucciones", columns: ["Paso", "Detalle"], rows: [["1", "Leer la cédula"]] }]);
    expect(normalizePersistedXlsformWorkbook(JSON.parse(JSON.stringify(libro)))).not.toHaveProperty("otras_hojas");
  });
  it("una hoja propia con columnas por idioma se conserva tal cual", () => {
    const hoja = { name: "Glosario", columns: ["termo", "label::en", "label::es"], rows: [["hh", "Household", "Hogar"]] };
    const n = normalizePersistedXlsformWorkbook(JSON.parse(JSON.stringify({ ...libro, otras_hojas: [hoja] })));
    expect(n?.otras_hojas).toEqual([hoja]);
  });
});
