// Filtro "según otra respuesta" desde la ficha (flujos 2026-12-07). Mata: ofrecer como madre una pregunta posterior o
// la misma lista, crear una columna nueva y vacía cuando la lista ya traía la de la madre, no asignar por el código
// (0401 con 04), pisar lo asignado a mano, y decir "todas" cuando quedaron opciones sin respuesta.
import { describe, expect, test } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { getCell } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";
import { filtrarSegun, fraseResultado, madresPosibles } from "./modeloFiltroFicha";

function libro(choices: string[][], columnas = ["list_name", "name", "label"]): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows: [["select_one dep", "dep", "Departamento"], ["select_one prov", "prov", "Provincia"], ["select_multiple dep", "otra", "Después"]] },
    choices: { name: "choices", columns: columnas, rows: choices },
    settings: { name: "settings", columns: [], rows: [] },
  };
}
const deps = [["dep", "04", "Arequipa"], ["dep", "15", "Lima"]];

describe("madresPosibles", () => {
  test("solo selecciones anteriores con otra lista", () => {
    const wb = libro(deps);
    const s = parseBuilderStructure(wb.survey);
    expect(madresPosibles(s, 1, "prov").map((n) => n.name)).toEqual(["dep"]);
    expect(madresPosibles(s, 0, "dep")).toEqual([]);
  });
});

describe("filtrarSegun", () => {
  test("usa la columna que ya trae los códigos de la madre", () => {
    const wb = libro([...deps.map((r) => [...r, ""]), ["prov", "0401", "Arequipa", "04"], ["prov", "1501", "Lima", "15"]], ["list_name", "name", "label", "departamento"]);
    const r = filtrarSegun(wb, 1, "prov", "dep");
    expect(r.yaLlena).toBe(true);
    expect(r.columna).toBe("departamento");
    expect(getCell(r.libro.survey, 1, "choice_filter")).toBe("departamento=${dep}");
    expect(r.libro.choices.columns).toEqual(["list_name", "name", "label", "departamento"]);
    expect(fraseResultado(r, "Departamento")).toBe('La lista ya traía la columna: las 2 opciones quedaron con su respuesta de "Departamento".');
  });
  test("sin columna, la crea y asigna por el comienzo del código", () => {
    const wb = libro([...deps, ["prov", "0401", "Arequipa"], ["prov", "1501", "Lima"], ["prov", "9901", "Ninguna"]]);
    const r = filtrarSegun(wb, 1, "prov", "dep");
    expect(r.yaLlena).toBe(false);
    expect(r.columna).toBe("filtro_dep");
    expect(r).toMatchObject({ asignadas: 2, sinAsignar: 1, total: 3 });
    expect(fraseResultado(r, "Departamento")).toBe('Se asignaron por el código: 2 opciones de 3 quedaron con su respuesta de "Departamento". 1 opción no aparecerá hasta asignarlas en Filtros de opciones.');
  });
  test("códigos sin relación: ninguna asignada, se dice", () => {
    const wb = libro([...deps, ["prov", "a", "Uno"], ["prov", "b", "Dos"]]);
    const r = filtrarSegun(wb, 1, "prov", "dep");
    expect(r.asignadas).toBe(0);
    expect(fraseResultado(r, "Departamento")).toContain("Ninguna opción tiene todavía su respuesta");
  });
});
