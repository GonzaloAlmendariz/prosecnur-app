/** H19: el formulario final cuenta sus preguntas por tipo y sus listas de opciones. */
import { describe, expect, it } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import { resumenDelFormulario } from "./modeloDelFormulario";

const v = (name: string, tipo_xlsform: string, opciones: string[] = [], extra: Partial<DataReviewVariable> = {}): DataReviewVariable => ({
  name, tipo_xlsform, seccion: "", included: true, label_actual: name, label_original: name, n_non_missing: 1, n_missing: 0,
  opciones: opciones.map((code) => ({ code, label: `op ${code}`, count: 0 })), ...extra,
});

describe("resumen del formulario final", () => {
  it("cuenta preguntas por tipo sin columnas de la base ni opciones de múltiple, y listas compartidas una vez", () => {
    const r = resumenDelFormulario([
      v("p1", "select_one si_no", ["1", "2"]),
      v("p2", "select_one si_no", ["1", "2"]),
      v("p3", "select_multiple m", ["a", "b", "c"]),
      v("p3/a", "dummy_select_multiple", [], { dummy_parent: "p3" }),
      v("edad", "integer"),
      v("total", "calculate"),
      v("_uuid", ""),
    ]);
    expect(r.preguntas).toBe(5);
    expect(r.listas).toBe(2);
    expect(r.opciones).toBe(5);
    expect(r.porTipo.map((t) => [t.nombre, t.preguntas])).toEqual([["Única", 2], ["Calculada", 1], ["Múltiple", 1], ["Numérica", 1]]);
  });

  it("sin variables no hay preguntas", () => {
    expect(resumenDelFormulario([])).toEqual({ preguntas: 0, listas: 0, opciones: 0, porTipo: [] });
  });
});
