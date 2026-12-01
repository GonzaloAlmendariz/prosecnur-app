// Mejora 2 del contraste con el manual (2026-12-01): eliminar un experimento desde su pestaña.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { leerOrden } from "./modeloOrden";
import { quitarBloque, quitarOrden } from "./quitarExperimento";

const wb = (survey: string[][], choices: string[][] = []): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label", "relevant", "parameters", "calculation"], rows: survey },
  choices: { columns: ["list_name", "name", "label"], rows: choices },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
});

describe("quitar un experimento", () => {
  it("borra sus filas y su lista si nadie más la usa", () => {
    const d = wb([
      ["text", "antes", "Antes", "", "", ""],
      ["select_one ex_lista", "ex_1", "Par 1", "", "", ""],
      ["calculate", "ex_sorteo", "", "", "", "once(random())"],
      ["text", "despues", "Después", "", "", ""],
    ], [["ex_lista", "1", "A"], ["otra", "1", "B"]]);
    expect(quitarBloque(d, [1, 2], "ex_lista")).toEqual({ ok: true });
    expect(d.survey.rows.map((r) => r[1])).toEqual(["antes", "despues"]);
    expect(d.choices.rows.map((r) => r[0])).toEqual(["otra"]);
  });

  it("no borra nada si otra pregunta usa una de sus variables, y dice cuál", () => {
    const d = wb([
      ["select_one ex_lista", "ex_1", "Par 1", "", "", ""],
      ["text", "p9", "P9", "${ex_1} = '1'", "", ""],
    ]);
    const r = quitarBloque(d, [0], "ex_lista");
    expect(r.ok).toBe(false);
    expect(d.survey.rows).toHaveLength(2);
  });

  it("orden al azar: las preguntas quedan sin randomize y se borra la semilla", () => {
    const d = wb([
      ["calculate", "or_semilla", "", "", "", "once(int(random() * 100000))"],
      ["select_one l", "p1", "P1", "", "randomize=true seed=${or_semilla}", ""],
      ["text", "p2", "P2", "${p1} = '1'", "", ""],
    ]);
    const lectura = leerOrden(d)[0]!;
    expect(quitarOrden(d, lectura)).toEqual({ ok: true });
    expect(d.survey.rows.map((r) => [r[1], r[4]])).toEqual([["p1", ""], ["p2", ""]]);
  });
});
