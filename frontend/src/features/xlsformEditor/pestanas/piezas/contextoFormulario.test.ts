// H18 (0.11.3): los desplegables de los bloques muestran las referencias como la Estructura y Probar.
import { expect, test } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import type { XlsformEditorSheet } from "../../types";
import { contextoDesdeFormulario } from "./contextoFormulario";

const survey: XlsformEditorSheet = {
  columns: ["type", "name", "label"],
  rows: [
    ["begin_repeat", "miembros", "Miembros del hogar"],
    ["text", "nombre_m", "Primer nombre del miembro del hogar"],
    ["integer", "edad_m", "¿Cuántos años tiene **${nombre_m}**?"],
    ["end_repeat", "", ""],
    ["integer", "total", "Total"],
  ],
} as XlsformEditorSheet;

test("el enunciado cita ${nombre_m} por su etiqueta entre corchetes", () => {
  const s = parseBuilderStructure(survey);
  const ctx = contextoDesdeFormulario(s, s.outline.find((n) => n.name === "total")!, [], "calculo");
  expect(ctx.preguntas.find((p) => p.nombre === "edad_m")?.enunciado).toBe("¿Cuántos años tiene [Primer nombre del miembro del hogar]?");
});
