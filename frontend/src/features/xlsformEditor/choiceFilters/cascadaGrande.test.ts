// Cascadas con listas grandes: asignar en bloque, asignar por código (0401 con 04) y reconocer una columna que ya trae
// los códigos de la madre.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { codigosDeRespuestas, columnaYaLlena } from "./cascada";
import { asignarCascadaEnBloque, asignarCascadaPorCodigo } from "./escrituraFiltros";

const wb: XlsformEditorWorkbook = {
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_one dep", "dep", "Departamento", ""],
      ["select_one prov", "prov", "Provincia", "filtro_dep=${dep}"],
    ],
  },
  choices: {
    name: "choices",
    columns: ["list_name", "name", "label", "filtro_dep", "ubigeo_dep", "nota"],
    rows: [
      ["dep", "04", "Arequipa", "", "", ""], ["dep", "15", "Lima", "", "", ""],
      ["prov", "0401", "Arequipa", "", "04", "capital"], ["prov", "0402", "Camaná", "", "04", ""],
      ["prov", "1501", "Lima", "15", "15", "capital"], ["prov", "9901", "Otra", "", "", ""],
    ],
  },
  settings: { name: "settings", columns: [], rows: [] },
};
const celda = (w: XlsformEditorWorkbook, codigo: string, col = "filtro_dep") =>
  w.choices.rows.find((r) => r[0] === "prov" && r[1] === codigo)?.[w.choices.columns.indexOf(col)];

describe("cascada con listas grandes", () => {
  it("asigna en bloque las opciones elegidas a una respuesta y las quita", () => {
    const w1 = asignarCascadaEnBloque(wb, "prov", "filtro_dep", "igual", ["0401", "0402"], "04", true);
    expect([celda(w1, "0401"), celda(w1, "0402"), celda(w1, "1501")]).toEqual(["04", "04", "15"]);
    const w2 = asignarCascadaEnBloque(w1, "prov", "filtro_dep", "igual", ["0401", "1501"], "04", false);
    expect([celda(w2, "0401"), celda(w2, "0402"), celda(w2, "1501")]).toEqual(["", "04", "15"]);
  });

  it("asigna por código solo las celdas vacías y dice cuáles no encontraron respuesta", () => {
    const r = asignarCascadaPorCodigo(wb, "prov", "filtro_dep", codigosDeRespuestas(wb, "dep"));
    expect(r.asignadas).toBe(2);
    expect(r.sinMadre).toEqual(["9901"]);
    expect([celda(r.wb, "0401"), celda(r.wb, "0402"), celda(r.wb, "1501"), celda(r.wb, "9901")]).toEqual(["04", "04", "15", ""]);
  });

  it("reconoce la columna que ya trae los códigos de la madre", () => {
    expect(columnaYaLlena(wb.choices, "prov", codigosDeRespuestas(wb, "dep"))).toEqual({ columna: "ubigeo_dep", asignadas: 3 });
    expect(columnaYaLlena(wb.choices, "prov", ["x"])).toBeNull();
  });
});
