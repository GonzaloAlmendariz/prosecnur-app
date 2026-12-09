// =============================================================================
// shell/formCardMetrics.ts — métricas ligeras de una tarjeta de formulario
// =============================================================================
// El hub pinta una tarjeta por formulario con dos números: cuántas preguntas
// tiene y cuántas secciones, los mismos que la barra del editor. Se calculan
// sobre el workbook (localStorage), sin ir al backend. La lógica es pura y
// testeada: el `.tsx` de la tarjeta solo la presenta.
// =============================================================================

import type { XlsformEditorWorkbook } from "../types";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildSuiteMetrics } from "./editorMetrics";

export type FormCardMetrics = {
  /** Preguntas, con el mismo conteo que la barra del editor y el Resumen (`buildSuiteMetrics`): sin inicio, fin,
   *  ocultos ni filas técnicas de un ranking. Antes la tarjeta contaba "campos" y no cuadraba con la barra
   *  (62 campos frente a 47 preguntas en la práctica de la capacitación, 2026-12-03). */
  questions: number;
  /** Secciones y repeticiones, como la barra: sin los grupos técnicos de un ranking. */
  sections: number;
};

/** Cuenta preguntas y secciones con la misma función que la barra del editor. Defensivo: sin hoja o sin `type`, ceros. */
export function computeFormMetrics(
  workbook: XlsformEditorWorkbook | null | undefined,
): FormCardMetrics {
  const survey = workbook?.survey;
  if (!workbook || !survey || !Array.isArray(survey.rows) || survey.rows.length === 0) {
    return { questions: 0, sections: 0 };
  }
  if (!survey.columns.includes("type")) return { questions: 0, sections: 0 };
  const m = buildSuiteMetrics(buildXlsformIndex(workbook).structure, 0, []);
  return { questions: m.fields, sections: m.sections };
}

/**
 * Formatea un timestamp de guardado a texto relativo en español
 * ("hace 3 min", "hace 2 d"). `now` es inyectable para tests.
 */
export function formatRelativeSavedAt(ts: number, now: number = Date.now()): string {
  const diffMs = now - ts;
  if (diffMs < 0) return "hace un momento";
  const sec = Math.floor(diffMs / 1000);
  if (sec < 45) return "hace un momento";
  const min = Math.floor(sec / 60);
  if (min < 1) return "hace instantes";
  if (min < 60) return `hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `hace ${hr} h`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `hace ${day} d`;
  const month = Math.floor(day / 30);
  if (month < 12) return `hace ${month} mes${month === 1 ? "" : "es"}`;
  const year = Math.floor(day / 365);
  return `hace ${year} año${year === 1 ? "" : "s"}`;
}

export type FormOrigin = "blank" | "xlsform" | "surveymonkey";

/** Normaliza el `kind` del origen a uno de los tres tipos conocidos. */
export function normalizeOrigin(kind: string | null | undefined): FormOrigin {
  if (kind === "xlsform") return "xlsform";
  if (kind === "surveymonkey") return "surveymonkey";
  return "blank";
}

/** Etiqueta humana del origen de un formulario. */
export function originLabel(origin: FormOrigin): string {
  switch (origin) {
    case "xlsform":
      return "Importado de XLSForm";
    case "surveymonkey":
      return "Traducido de SurveyMonkey";
    default:
      return "Creado de cero";
  }
}
