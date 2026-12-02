// La tarjeta de la biblioteca y la cabecera del editor cuentan los mismos avisos (decisión de Gonzalo, 2026-12-01).
// Caso real: la Encuesta de medios decía "106 avisos" en la tarjeta (todos "no se pudo interpretar" del servidor sobre
// expresiones que el editor lee) y "67 avisos" en el editor.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "../parsing/diagnostics";
import { avisosDelFormulario } from "./avisosDelFormulario";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "required", "relevant", "constraint"],
    rows: [
      ["select_multiple medios", "p2", "Medios", "", "", ""],
      ["select_one lugares", "p2_l1", "Uno", "yes", "selected(${p2}, '1')", ". <= count-selected(${p2})"],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [["medios", "1", "Uno"], ["medios", "2", "Dos"], ["lugares", "1", "1.º"], ["lugares", "2", "2.º"]] },
  settings: { columns: ["form_title", "form_id"], rows: [["Demo", "demo"]] },
};

describe("avisos de la tarjeta", () => {
  const fila = buildXlsformIndex(wb).structure.outline.find((n) => n.name === "p2_l1")!.rowIndex;
  const delServidor = [{ id: `ast-unparseable-constraint-${fila}`, title: "Validación no se pudo interpretar", detail: "" }];

  it("son los mismos que cuenta la cabecera del editor", () => {
    const index = buildXlsformIndex(wb);
    const editor = fusionarDiagnosticos(buildDiagnostics(wb, index), delServidor.map((d) => ({ ...d, level: "warn" as const })), expresionesLeidas(index))
      .filter((d) => d.level !== "error");
    const tarjeta = avisosDelFormulario(wb, delServidor);
    expect(tarjeta.map((d) => d.id)).toEqual(editor.map((d) => d.id));
    // El "no se pudo interpretar" que el editor lee no entra; la nota "Obligatoria solo cuando se muestra" sí.
    expect(tarjeta.map((d) => d.title)).toEqual(["Obligatoria solo cuando se muestra"]);
  });

  it("sin el workbook en esta máquina, quedan los del servidor", () => {
    expect(avisosDelFormulario(null, delServidor)).toEqual(delServidor);
  });
});
