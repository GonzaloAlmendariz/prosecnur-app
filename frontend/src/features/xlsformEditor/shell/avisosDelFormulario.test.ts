// La tarjeta de la biblioteca y la cabecera del editor cuentan los mismos avisos (decisión de Gonzalo, 2026-12-01).
// Caso real: la Encuesta de medios decía "106 avisos" en la tarjeta (todos "no se pudo interpretar" del servidor sobre
// expresiones que el editor lee) y "67 avisos" en el editor.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "../parsing/diagnostics";
import { avisosDelFormulario, cuentaComoAviso } from "./avisosDelFormulario";
import { deriveEditorHeaderStatus } from "./editorHeaderStatus";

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

  it("cuentan lo mismo que la cabecera del editor; la nota se lista aparte y no suma (2026-12-02)", () => {
    const index = buildXlsformIndex(wb);
    const diagnosticos = fusionarDiagnosticos(buildDiagnostics(wb, index), delServidor.map((d) => ({ ...d, level: "warn" as const })), expresionesLeidas(index));
    const { avisos, notas } = avisosDelFormulario(wb, delServidor);
    expect(avisos).toHaveLength(diagnosticos.filter(cuentaComoAviso).length);
    // El "no se pudo interpretar" que el editor lee no entra; "Obligatoria solo cuando se muestra" es nota.
    expect(avisos).toEqual([]);
    expect(notas.map((d) => d.title)).toEqual(["Obligatoria solo cuando se muestra"]);
  });

  it("sin el workbook en esta máquina, quedan los del servidor", () => {
    expect(avisosDelFormulario(null, delServidor)).toEqual({ avisos: delServidor, notas: [] });
  });
});

describe("cabecera con solo notas", () => {
  // Mata: contar las notas como avisos ("67 avisos" en la Encuesta de medios) y su contrario, la buena noticia en verde
  // cuando lo que hay son notas.
  const notas = Array.from({ length: 67 }, (_, i) => ({ id: `required-with-relevant-${i}`, level: "info" as const, title: "Obligatoria solo cuando se muestra", detail: "", rowIndex: i, nota: true }));
  it("con 67 notas dice Sin avisos, sin el verde de todo en orden", () => {
    const e = deriveEditorHeaderStatus(notas, null);
    expect(e.avisoCount).toBe(0);
    expect(e.notaCount).toBe(67);
    expect(e.label).toBe("Sin avisos");
    expect(e.tone).not.toBe("ok");
  });
  it("una advertencia junto a las notas cuenta 1 aviso", () => {
    const e = deriveEditorHeaderStatus([...notas, { id: "w", level: "warn", title: "x", detail: "" }], null);
    expect(e.label).toBe("1 aviso");
  });
  it("sin nada, la buena noticia", () => {
    expect(deriveEditorHeaderStatus([], null).tone).toBe("ok");
  });
});
