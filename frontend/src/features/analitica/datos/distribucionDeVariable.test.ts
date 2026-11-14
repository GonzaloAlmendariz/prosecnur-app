import { describe, expect, it } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import { distribucionDeVariable, formatoPorcentaje, tituloDelInspector } from "./distribucionDeVariable";

function variable(patch: Partial<DataReviewVariable> = {}): DataReviewVariable {
  return {
    name: "p1", tipo_xlsform: "select_one sexo", seccion: "", included: true, label_actual: "Sexo",
    label_original: "Sexo", n_non_missing: 400, n_missing: 13, opciones: [], ...patch,
  };
}

const etiqueta = (code: string) => ({ "1": "Hombre", "2": "Mujer", "3": "Otro" } as Record<string, string>)[code] ?? "";

describe("tituloDelInspector", () => {
  it("la etiqueta es el título y el código va debajo, no pegado con una coma", () => {
    expect(tituloDelInspector("name_enumerator", "¿Cuál es su nombre?")).toEqual({ titulo: "¿Cuál es su nombre?", codigo: "name_enumerator" });
  });

  it("sin etiqueta, o con la etiqueta igual al código, el código es el título y no se repite", () => {
    expect(tituloDelInspector("start_time_1", "")).toEqual({ titulo: "start_time_1", codigo: null });
    expect(tituloDelInspector("start_time_1", "start_time_1")).toEqual({ titulo: "start_time_1", codigo: null });
  });
});

describe("distribucionDeVariable", () => {
  it("ordena por casos y da el porcentaje sobre los casos con dato, que es la base declarada", () => {
    const d = distribucionDeVariable(variable({
      n_non_missing: 400,
      opciones: [{ code: "1", label: "", count: 190 }, { code: "2", label: "", count: 210 }, { code: "3", label: "", count: 0 }],
    }), etiqueta);
    expect(d.tipo).toBe("lista");
    if (d.tipo !== "lista") return;
    expect(d.base).toBe(400);
    expect(d.categorias.map((c) => [c.etiqueta, c.casos])).toEqual([["Mujer", 210], ["Hombre", 190]]);
    expect(formatoPorcentaje(d.categorias[0].porcentaje)).toBe("52.5 %");
    // Una opción sin casos no ocupa un lugar entre las más frecuentes.
    expect(d.restantes).toBe(0);
    expect(d.multiple).toBe(false);
  });

  it("muestra cinco y cuenta las demás con casos", () => {
    const opciones = Array.from({ length: 8 }, (_, i) => ({ code: String(i + 1), label: "", count: 10 + i }));
    const d = distribucionDeVariable(variable({ n_non_missing: 100, opciones }), () => "");
    if (d.tipo !== "lista") throw new Error("se esperaba la lista");
    expect(d.categorias).toHaveLength(5);
    expect(d.categorias[0].code).toBe("8");
    // Sin etiqueta, la categoría se nombra por su código.
    expect(d.categorias[0].etiqueta).toBe("8");
    expect(d.restantes).toBe(3);
  });

  it("en una múltiple la base sigue siendo los casos con dato y se marca que los porcentajes suman más de 100", () => {
    const d = distribucionDeVariable(variable({
      tipo_xlsform: "select_multiple fuentes", n_non_missing: 50,
      opciones: [{ code: "1", label: "", count: 40 }, { code: "2", label: "", count: 30 }],
    }), etiqueta);
    if (d.tipo !== "lista") throw new Error("se esperaba la lista");
    expect(d.multiple).toBe(true);
    expect(d.categorias.reduce((suma, c) => suma + c.porcentaje, 0)).toBeGreaterThan(100);
  });

  it("sin opciones con conteo (texto) o sin casos con dato no inventa una distribución", () => {
    expect(distribucionDeVariable(variable({ tipo_xlsform: "text", opciones: [] }), etiqueta)).toEqual({ tipo: "sin-opciones" });
    expect(distribucionDeVariable(variable({ n_non_missing: 0, opciones: [{ code: "1", label: "", count: 0 }] }), etiqueta)).toEqual({ tipo: "sin-casos" });
    expect(distribucionDeVariable(variable({ opciones: [{ code: "1", label: "", count: 0 }] }), etiqueta)).toEqual({ tipo: "sin-casos" });
  });
});
