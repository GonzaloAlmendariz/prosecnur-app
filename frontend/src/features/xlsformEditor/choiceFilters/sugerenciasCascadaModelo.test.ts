// Mata: una cascada evidente (provincia después de departamento, con códigos que empiezan con el del departamento)
// que la pestaña no propone, una propuesta sin evidencia o una que deja la columna vacía.
import { describe, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { asignacionesActuales } from "./cascada";
import { aplicarSugerencia, sugerirCascadas } from "./sugerenciasCascadaModelo";

const wb = (extra: string[][] = []): XlsformEditorWorkbook => ({
  survey: {
    columns: ["type", "name", "label"],
    rows: [["select_one dep", "departamento", "Departamento"], ["select_one sn", "acepta", "¿Acepta?"], ["select_one prov", "provincia", "Provincia"], ...extra],
  },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [
      ["dep", "15", "Lima"], ["dep", "04", "Arequipa"],
      ["sn", "1", "Sí"], ["sn", "2", "No"],
      ["prov", "1501", "Lima"], ["prov", "1502", "Barranca"], ["prov", "0401", "Arequipa"],
    ],
  },
  settings: { columns: [], rows: [] },
});

const sugerir = (w: XlsformEditorWorkbook) => sugerirCascadas(buildXlsformIndex(w).structure, w.choices);

describe("cascadas sin declarar", () => {
  test("propone provincia según departamento por el comienzo del código, saltando una pregunta sin relación", () => {
    const [s, ...resto] = sugerir(wb());
    expect(resto).toHaveLength(0);
    expect(s).toMatchObject({ hija: "provincia", madre: "departamento", columna: "filtro_departamento", columnaExistente: false, cubiertas: 3, total: 3 });
    expect(s!.tituloHija).toBe("Provincia");
  });

  test("al aplicarla, la columna queda llena y la pregunta filtrada", () => {
    const w = wb();
    const s = sugerir(w)[0]!;
    const out = aplicarSugerencia(w, s);
    expect(out.survey.rows[2]![out.survey.columns.indexOf("choice_filter")]).toBe("filtro_departamento=${departamento}");
    expect(asignacionesActuales(out.choices, "prov", "filtro_departamento")).toEqual({ "1501": "15", "1502": "15", "0401": "04" });
    expect(sugerir(out)).toHaveLength(0);
  });

  test("sin evidencia no propone nada", () => {
    const w = wb();
    w.choices.rows = w.choices.rows.map((r) => (r[0] === "prov" ? [r[0], `p${r[1]}`, r[2]!] : r));
    expect(sugerir(w)).toHaveLength(0);
  });

  test("una columna que ya asigna las opciones se usa tal cual", () => {
    const w = wb();
    w.choices.columns = [...w.choices.columns, "dep"];
    w.choices.rows = w.choices.rows.map((r) => (r[0] === "prov" ? [...r, r[1]!.slice(0, 2)] : [...r, ""]));
    w.choices.rows = w.choices.rows.map((r) => (r[0] === "prov" ? [r[0], `p${r[1]}`, r[2]!, r[3]!] : r));
    const [s] = sugerir(w);
    expect(s).toMatchObject({ columna: "dep", columnaExistente: true, cubiertas: 3 });
  });
});
