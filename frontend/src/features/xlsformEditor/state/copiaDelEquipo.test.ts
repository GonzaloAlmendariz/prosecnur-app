import { describe, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { copiaSinEnviar, mismoContenido } from "./copiaDelEquipo";
import type { PersistedSnapshot } from "./persistence";

function libro(label: string, columnas = ["type", "name", "label"]): XlsformEditorWorkbook {
  const fila: Record<string, string> = { type: "text", name: "p1", label };
  return {
    survey: { name: "survey", columns: columnas, rows: [columnas.map((c) => fila[c] ?? "")] },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
    settings: { name: "settings", columns: ["form_title"], rows: [["Estudio"]] },
    paper: null,
    diagnostico: null,
    surveyMonkeyLogic: null,
  };
}
const copia = (label: string, savedAt: number): PersistedSnapshot => ({ workbook: libro(label), savedAt, sourceName: null, sourceKind: null });

describe("copia del equipo frente a la del proyecto", () => {
  test("se ofrece solo si es más reciente y dice otra cosa", () => {
    expect(copiaSinEnviar(copia("Nueva", 20), copia("Vieja", 10))?.savedAt).toBe(20);
    expect(copiaSinEnviar(copia("Vieja", 10), copia("Nueva", 20))).toBeNull();
    expect(copiaSinEnviar(copia("Igual", 20), copia("Igual", 10))).toBeNull();
    expect(copiaSinEnviar(copia("Nueva", 20), null)).toBeNull();
  });

  test("el orden de las columnas y las vacías no cuentan como diferencia", () => {
    expect(mismoContenido(libro("A"), libro("A", ["name", "label", "type", "hint"]))).toBe(true);
    expect(mismoContenido(libro("A"), libro("B"))).toBe(false);
  });
});
