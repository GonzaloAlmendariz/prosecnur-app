// Mata: que la revisión del Editor XLSForm diga "2 errores" de un formulario recién creado mientras la cabecera dice
// "Formulario vacío" (F18 de la auditoría).
import { expect, test } from "vitest";
import type { BuilderDiagnostic } from "../types";
import { esFormularioVacio } from "./PanelFila";

const d = (id: string, level: BuilderDiagnostic["level"]) => ({ id, level, title: id, detail: "" }) as BuilderDiagnostic;

test("sin preguntas y con solo los ajustes pendientes es un formulario vacío", () => {
  expect(esFormularioVacio([d("settings-form-title", "warn"), d("settings-form-id-empty", "error"), d("no_substantive_questions", "error")])).toBe(true);
});

test("con un error que no es de ajustes, o con preguntas, no lo es", () => {
  expect(esFormularioVacio([d("no_substantive_questions", "error"), d("orphan-end-3", "error")])).toBe(false);
  expect(esFormularioVacio([d("settings-form-id-empty", "error")])).toBe(false);
});
