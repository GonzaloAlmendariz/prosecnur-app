import { describe, expect, it } from "vitest";
import {
  buildOperationalStatusLabels,
  buildOperationalNarratives,
  defaultOperationalConfig,
  hasOperationalConfigChanges,
  normalizeOperationalConfig,
  rankOperationalVariables,
  validateOperationalConfig,
  avisoDelPeriodo,
} from "./operationalControlsModel";
import type { ExploradorVariable } from "./types";

describe("operational controls model", () => {
  it("uses conservative disabled defaults and fixed missing policies", () => {
    expect(defaultOperationalConfig()).toEqual({
      version: 2,
      field_period: {
        enabled: false,
        variable: "",
        start_date: "",
        end_date: "",
        timezone: "America/Lima",
      },
      duplicates: {
        enabled: false,
        variables: [],
        matching_method: "response_similarity",
        similarity_threshold: 0.9,
        minimum_coverage: 0.8,
      },
      // Los roles del estudio nacen apagados y vacíos: declarar es un acto del
      // analista, y un proyecto que ya existía no debe reetiquetarse solo.
      identity: { enabled: false, variables: [], agent_variable: "", survey_number_variable: "", typist_variable: "" },
      caso_valido: { enabled: false, condiciones: [] },
      abiertas: { enabled: false, variables: [] },
    });
  });

  it("no inventa roles cuando el backend los omite", () => {
    // Un `.pulso` guardado antes de que estos roles existieran llega sin ellos.
    const normalized = normalizeOperationalConfig({ version: 2 });
    expect(normalized.identity).toEqual({ enabled: false, variables: [], agent_variable: "", survey_number_variable: "", typist_variable: "" });
    expect(normalized.caso_valido).toEqual({ enabled: false, condiciones: [] });
    expect(normalized.abiertas).toEqual({ enabled: false, variables: [] });
  });

  it("conserva el número de encuesta y el digitador declarados", () => {
    const n = normalizeOperationalConfig({ version: 2, identity: { survey_number_variable: " nro_encuesta ", typist_variable: "digitador" } } as never);
    expect([n.identity.survey_number_variable, n.identity.typist_variable]).toEqual(["nro_encuesta", "digitador"]);
  });

  it("descarta condiciones de validez incompletas en vez de guardarlas rotas", () => {
    const normalized = normalizeOperationalConfig({
      version: 2,
      caso_valido: {
        enabled: true,
        condiciones: [
          { variable: "consent", operador: "==", valores: ["si"] },
          { variable: "", operador: "==", valores: ["x"] },        // sin variable
          { variable: "otra", operador: "==", valores: [] },        // sin valores
          { variable: "tercera", operador: "raro", valores: ["a"] } as never,
        ],
      },
    });
    expect(normalized.caso_valido.condiciones).toHaveLength(2);
    expect(normalized.caso_valido.condiciones[0].variable).toBe("consent");
    // Un operador inválido no invalida la condición: cae al comparador por
    // defecto, que es el más conservador.
    expect(normalized.caso_valido.condiciones[1].operador).toBe("==");
  });

  it("normalizes backend input without silently enabling or selecting controls", () => {
    const normalized = normalizeOperationalConfig({
      version: 2,
      field_period: {
        enabled: false,
        variable: "",
        start_date: "",
        end_date: "",
        timezone: "",
      },
      duplicates: {
        enabled: false,
        variables: [],
        matching_method: "response_similarity",
        similarity_threshold: 0.9,
        minimum_coverage: 0.8,
      },
    });
    expect(normalized.field_period.timezone).toBe("America/Lima");
    expect(normalized.duplicates.variables).toEqual([]);
  });

  it("validates atomic build requirements and date order", () => {
    const config = defaultOperationalConfig();
    config.field_period = {
      enabled: true,
      variable: "field_date",
      start_date: "2026-07-10",
      end_date: "2026-07-01",
      timezone: "America/Lima",
    };
    config.duplicates.enabled = true;
    expect(validateOperationalConfig(config)).toEqual({
      field_period: "El inicio del operativo no puede ser posterior al cierre.",
      duplicates: "Elige al menos 10 preguntas para comparar respuestas con suficiente precisión.",
    });
  });

  it("compares configs independently from multi-select order", () => {
    const applied = defaultOperationalConfig();
    applied.duplicates = {
      enabled: true,
      variables: Array.from({ length: 10 }, (_, index) => `q${index + 1}`),
      matching_method: "response_similarity",
      similarity_threshold: 0.9,
      minimum_coverage: 0.8,
    };
    const draft = structuredClone(applied);
    draft.duplicates.variables.reverse();
    expect(hasOperationalConfigChanges(draft, applied)).toBe(false);
    draft.field_period.enabled = true;
    expect(hasOperationalConfigChanges(draft, applied)).toBe(true);
  });

  it("only reorders suggestions; it does not create a selection", () => {
    const vars: ExploradorVariable[] = [
      variable("notes", "texto"),
      variable("mand_Date", "fecha"),
      variable("telephone", "texto"),
    ];
    expect(rankOperationalVariables(vars, "period")[0]?.name).toBe("mand_Date");
    expect(rankOperationalVariables(vars, "duplicates")[0]?.name).not.toBe("telephone");
    expect(defaultOperationalConfig().field_period.variable).toBe("");
  });

  it("describes universe, condition, violation and action explicitly", () => {
    const config = defaultOperationalConfig();
    config.duplicates = {
      enabled: true,
      variables: Array.from({ length: 10 }, (_, index) => `q${index + 1}`),
      matching_method: "response_similarity",
      similarity_threshold: 0.9,
      minimum_coverage: 0.8,
    };
    const narrative = buildOperationalNarratives(config)[0];
    expect(narrative?.variables).toContain("10 preguntas");
    expect(narrative?.universe).toContain("después de retirar las pruebas");
    expect(narrative?.condition).toContain("90%");
    expect(narrative?.condition).toContain("80%");
    expect(narrative?.violation).toContain("ambas entrevistas");
    expect(narrative?.action).toContain("conservar o excluir");
    expect(JSON.stringify(narrative)).not.toMatch(/clave|tupla/i);
  });

  it("summarizes the manually configured field period and similarity threshold", () => {
    const config = defaultOperationalConfig();
    config.field_period = {
      enabled: true,
      variable: "end",
      start_date: "2026-06-30",
      end_date: "2026-07-06",
      timezone: "America/Lima",
    };
    config.duplicates.enabled = true;

    expect(buildOperationalStatusLabels(config)).toEqual({
      fieldPeriod: "Campo: 30 jun.–6 jul.",
      duplicates: "Similitud: 90%",
    });
  });
});

function variable(name: string, tipo: ExploradorVariable["tipo"]): ExploradorVariable {
  return { name, label: name, tipo, n_validos: 100, n_nulos: 0 };
}

// X1 (H12 del QA de la oleada 1): con el control apagado y sin fechas, la caja dice que no hay periodo declarado en vez
// de quedar apagada y vacía; con un periodo guardado (encendido o no) no dice nada, y no se inventa ninguna fecha.
describe("avisoDelPeriodo", () => {
  it("sin periodo guardado dice que no hay periodo declarado", () => {
    expect(avisoDelPeriodo(defaultOperationalConfig().field_period)).toBe("Sin periodo de campo declarado.");
  });

  it("con fechas guardadas no avisa, esté encendido o apagado", () => {
    const base = defaultOperationalConfig().field_period;
    const fechas = { ...base, start_date: "2026-08-12", end_date: "2026-11-04" };
    expect(avisoDelPeriodo(fechas)).toBeNull();
    expect(avisoDelPeriodo({ ...fechas, enabled: true })).toBeNull();
  });

  it("encendido sin fechas no avisa: lo dice el error de validación", () => {
    expect(avisoDelPeriodo({ ...defaultOperationalConfig().field_period, enabled: true })).toBeNull();
  });
});
