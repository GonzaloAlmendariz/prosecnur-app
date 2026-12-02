import { describe, expect, test } from "vitest";
import type { BuilderDiagnostic, XlsformEditorWorkbook } from "../types";
import { buildXlsformIndex } from "./buildIndex";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "./diagnostics";

// Caso real (Encuesta de medios DCI, V3): una grilla de orden donde cada fila no repite el lugar de las otras. El
// editor avisaba 221 "Ciclo detectado" por las restricciones cruzadas y 106 "no se pudo interpretar" del servidor
// sobre expresiones que ODK acepta y el editor lee. El formulario está publicado en Kobo.

function grilla(): XlsformEditorWorkbook {
  const filas = ["l1", "l2", "l3", "l4", "l88"];
  const restriccion = (yo: string) =>
    [". <= count-selected(${p2})", ...filas.filter((f) => f !== yo).map((f) => `. != \${p2_${f}}`)].join(" and ");
  return {
    survey: {
      name: "survey",
      columns: ["type", "name", "label", "relevant", "constraint", "choice_filter"],
      rows: [
        ["select_multiple medios", "p2", "¿Qué medios busca?", "", "count-selected(.) <= 5", ""],
        ["begin_group", "p2_orden", "", "count-selected(${p2}) > 1", "", ""],
        ...filas.map((f) => ["select_one lugares5", `p2_${f}`, `Medio ${f}`, `selected(\${p2}, '${f}')`, restriccion(f), "name <= count-selected(${p2})"]),
        ["end_group", "", "", "", "", ""],
        // Un ciclo de verdad, por condición: debe seguir avisándose.
        ["integer", "a", "A", "${b} > 0", "", ""],
        ["integer", "b", "B", "${a} > 0", "", ""],
      ],
    },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label"],
      rows: [
        ["medios", "l1", "Uno"], ["medios", "l2", "Dos"], ["medios", "l3", "Tres"], ["medios", "l4", "Cuatro"], ["medios", "l88", "Otro"],
        ["lugares5", "1", "1.º"], ["lugares5", "2", "2.º"], ["lugares5", "3", "3.º"], ["lugares5", "4", "4.º"], ["lugares5", "5", "5.º"],
      ],
    },
    settings: { name: "settings", columns: ["form_title", "form_id"], rows: [["Demo", "demo"]] },
  };
}

describe("avisos de una grilla de orden", () => {
  test("las restricciones cruzadas no son un ciclo; un ciclo por condición sí", () => {
    const wb = grilla();
    const ciclos = buildDiagnostics(wb, buildXlsformIndex(wb)).filter((d) => d.id.startsWith("cycle-"));
    expect(ciclos.map((d) => d.id)).toEqual(["cycle-a→b"]);
  });

  test("el 'no se pudo interpretar' del servidor se descarta solo si el editor lee la expresión", () => {
    const wb = grilla();
    const index = buildXlsformIndex(wb);
    const fila = index.structure.outline.find((n) => n.name === "p2_l3")!.rowIndex;
    const remoto = (col: string, row: number): BuilderDiagnostic => ({ id: `ast-unparseable-${col}-${row}`, level: "warn", rowIndex: row, title: "x", detail: "" });
    const leidas = expresionesLeidas(index);
    const fusion = fusionarDiagnosticos([], [remoto("constraint", fila), remoto("choice_filter", fila), remoto("relevant", 999)], leidas);
    // La fila 999 no existe: el editor no la leyó y el aviso queda (como informativo).
    expect(fusion.map((d) => [d.id, d.level])).toEqual([["ast-unparseable-relevant-999", "info"]]);
  });
  test("con un ranking compacto antes, la fila del id es la del survey expandido: se compara por rowIndex", () => {
    const wb = grilla();
    const index = buildXlsformIndex(wb);
    const fila = index.structure.outline.find((n) => n.name === "p2_l3")!.rowIndex;
    // El servidor ubica el aviso en la fila del editor, pero el id conserva la fila expandida (34 más abajo).
    const remoto: BuilderDiagnostic = { id: `ast-unparseable-constraint-${fila + 34}`, level: "warn", rowIndex: fila, title: "x", detail: "" };
    expect(fusionarDiagnosticos([], [remoto], expresionesLeidas(index))).toEqual([]);
  });
});
