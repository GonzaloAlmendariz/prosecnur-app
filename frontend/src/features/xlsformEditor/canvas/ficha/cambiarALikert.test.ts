import { describe, expect, test } from "vitest";
import { cambiarALikert, quitarLikert } from "./cambiarALikert";
import { rowToRecord } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";

const hoja = (filas: string[][]) => ({
  survey: { columns: ["type", "name", "label", "appearance"], rows: filas },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: [], rows: [] },
}) as unknown as XlsformEditorWorkbook;

describe("Escala Likert desde el menú del tipo", () => {
  test("una selección única conserva su lista y gana la apariencia likert en la misma edición", () => {
    const s = hoja([["select_one acuerdo", "sat", "Satisfacción", ""]]);
    cambiarALikert(s, 0);
    expect(rowToRecord(s.survey, 0)).toMatchObject({ type: "select_one acuerdo", appearance: "likert" });
  });
  test("un número entero pasa a selección única con la escala de acuerdo del banco y likert", () => {
    const s = hoja([["integer", "n_miembros", "Personas", ""]]);
    cambiarALikert(s, 0);
    const fila = rowToRecord(s.survey, 0);
    expect(fila.appearance).toBe("likert");
    const lista = fila.type!.replace("select_one ", "");
    expect(s.choices.rows.filter((r) => r[0] === lista).length).toBeGreaterThanOrEqual(5);
  });
  test("volver a selección única quita solo likert", () => {
    const s = hoja([["select_one acuerdo", "sat", "Satisfacción", "likert"]]);
    quitarLikert(s, 0);
    expect(rowToRecord(s.survey, 0).appearance).toBe("");
  });
});
