import { describe, expect, test } from "vitest";
import {
  computeFormMetrics,
  formatRelativeSavedAt,
  normalizeOrigin,
  originLabel,
} from "./formCardMetrics";
import type { XlsformEditorWorkbook } from "../types";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { wbDci } from "../ordenTabla/rankingExpandido.fixture";
import { buildSuiteMetrics } from "./editorMetrics";

function workbook(rows: string[][]): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
    settings: { name: "settings", columns: ["form_title"], rows: [["Encuesta"]] },
    paper: null,
    diagnostico: null,
    surveyMonkeyLogic: null,
  };
}

describe("computeFormMetrics", () => {
  // Capacitación (2026-12-03): la tarjeta decía "62 campos, 9 secciones" y la barra "47 preguntas, 11 secciones".
  // Mata: dos superficies con dos números para lo mismo. La tarjeta usa el conteo de la barra.
  test("cuenta igual que la barra del editor sobre el mismo workbook", () => {
    const casos = [
      wbDci(),
      workbook([
        ["start", "start", ""],
        ["end", "end", ""],
        ["hidden", "publico", ""],
        ["begin_group", "seccion_a", "Sección A"],
        ["text", "p1", "Pregunta 1"],
        ["select_one l", "p3", "Género"],
        ["text", "p3_other", "Otro (especifique)"],
        ["note", "n1", "Nota"],
        ["calculate", "c1", ""],
        ["end_group", "", ""],
        ["begin_repeat", "rep", "Bloque repetido"],
        ["integer", "p4", "Pregunta 4"],
        ["end_repeat", "", ""],
      ]),
    ];
    for (const wb of casos) {
      const barra = buildSuiteMetrics(buildXlsformIndex(wb).structure, 0, []);
      expect(computeFormMetrics(wb)).toEqual({ questions: barra.fields, sections: barra.sections });
    }
    expect(computeFormMetrics(casos[1])).toEqual({ questions: 4, sections: 2 });
  });

  test("defensivo ante workbook nulo o sin survey", () => {
    expect(computeFormMetrics(null)).toEqual({ questions: 0, sections: 0 });
    expect(computeFormMetrics(undefined)).toEqual({ questions: 0, sections: 0 });
  });

  test("sin columna type devuelve ceros", () => {
    const wb: XlsformEditorWorkbook = {
      survey: { name: "survey", columns: ["name", "label"], rows: [["p1", "x"]] },
      choices: { name: "choices", columns: [], rows: [] },
      settings: { name: "settings", columns: [], rows: [] },
      paper: null,
      diagnostico: null,
      surveyMonkeyLogic: null,
    };
    expect(computeFormMetrics(wb)).toEqual({ questions: 0, sections: 0 });
  });
});

describe("formatRelativeSavedAt", () => {
  const now = 1_000_000_000_000;
  test("recién para diferencias menores a 45s", () => {
    expect(formatRelativeSavedAt(now - 10_000, now)).toBe("hace un momento");
  });
  test("minutos", () => {
    expect(formatRelativeSavedAt(now - 5 * 60_000, now)).toBe("hace 5 min");
  });
  test("horas", () => {
    expect(formatRelativeSavedAt(now - 3 * 3_600_000, now)).toBe("hace 3 h");
  });
  test("días", () => {
    expect(formatRelativeSavedAt(now - 2 * 86_400_000, now)).toBe("hace 2 d");
  });
  test("meses en singular y plural", () => {
    expect(formatRelativeSavedAt(now - 31 * 86_400_000, now)).toBe("hace 1 mes");
    expect(formatRelativeSavedAt(now - 70 * 86_400_000, now)).toBe("hace 2 meses");
  });
  test("timestamp futuro cae a recién", () => {
    expect(formatRelativeSavedAt(now + 5_000, now)).toBe("hace un momento");
  });
});

describe("normalizeOrigin / originLabel", () => {
  test("normaliza kinds conocidos", () => {
    expect(normalizeOrigin("xlsform")).toBe("xlsform");
    expect(normalizeOrigin("surveymonkey")).toBe("surveymonkey");
    expect(normalizeOrigin(null)).toBe("blank");
    expect(normalizeOrigin("otro")).toBe("blank");
  });
  test("etiquetas humanas", () => {
    expect(originLabel("xlsform")).toContain("XLSForm");
    expect(originLabel("surveymonkey")).toContain("SurveyMonkey");
    expect(originLabel("blank")).toContain("cero");
  });
});
