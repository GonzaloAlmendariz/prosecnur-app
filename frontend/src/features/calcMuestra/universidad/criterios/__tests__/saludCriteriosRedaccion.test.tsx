/**
 * Oleada 3b, ítem 1: "Salud de los criterios" sin vocabulario del motor.
 *
 * El QA de aulas leyó en la pestaña `teacher_type` y `session_type` como nombre
 * de la variable, comillas angulares, "NINGUNA" en mayúsculas, "4965 de 5263"
 * sin separador y "1 categorías". La variable se nombra con el rótulo de
 * Variables y cada cifra concuerda con su número.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraSaludCriterios } from "../../../../../api/calcMuestra";
import { SaludCriteriosCard } from "../SaludCriteriosCard";

// Copia de lo que el motor publicó para HSVG2026 en el QA (2026-11-15).
const CRUDO = {
  schema: "calc_muestra_aulas_salud_criterios_v1",
  grain: "criterio",
  filas: [
    {
      criterion_id: "teacher_type", label: "teacher_type", columna: "teacher_type",
      columna_en_el_marco: true, aulas: 5263, aulas_con_valor: 4965, kind: "hierarchical",
      categorias_declaradas: 4, categorias_presentes: 0,
      categorias_ausentes: ["docente_contratado_contratado", "docente_ordinario_principal"],
      estado: "sin_coincidencia",
      aviso: "«teacher_type» declara 4 categorías y NINGUNA aparece en la columna teacher_type, que sí trae dato en 4965 de 5263 aulas: se está filtrando por valores que la base no usa.",
      por_facultad: [{ facultad: "DERECHO", aulas: 575, con_valor: 500 }],
    },
    {
      criterion_id: "session_type", label: "session_type", columna: "session_type",
      columna_en_el_marco: true, aulas: 5263, aulas_con_valor: 5263, kind: "flat",
      categorias_declaradas: 1, categorias_presentes: 0,
      categorias_ausentes: ["teorico_teorico_practico_teorico_laboratorio"],
      estado: "sin_coincidencia",
      aviso: "«session_type» declara 1 categorías y NINGUNA aparece en la columna session_type, que sí trae dato en 5263 de 5263 aulas: se está filtrando por valores que la base no usa.",
      por_facultad: [],
    },
    {
      criterion_id: "modality", label: "modality", columna: "modality",
      columna_en_el_marco: true, aulas: 5263, aulas_con_valor: 5263, kind: "flat",
      categorias_declaradas: 1, categorias_presentes: 1, categorias_ausentes: [],
      estado: "ok", aviso: "", por_facultad: [],
    },
  ],
};

function texto(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

describe("Salud de los criterios: redacción", () => {
  const html = renderToStaticMarkup(
    <SaludCriteriosCard salud={normalizeCalcMuestraSaludCriterios(CRUDO)} />,
  );
  const visible = texto(html);

  it("nombra la variable con el rótulo de Variables, no con la clave del motor", () => {
    expect(visible).toContain("Tipo de docente");
    expect(visible).toContain("Tipo de curso o sesión");
    expect(visible).not.toMatch(/teacher_type|session_type/);
  });

  it("sin comillas angulares, sin NINGUNA en mayúsculas y con separador de miles", () => {
    expect(visible).not.toMatch(/[«»]/);
    expect(visible).not.toContain("NINGUNA");
    expect(visible).not.toMatch(/\b4965\b|\b5263\b/);
    expect(visible).toContain("4,965 de 5,263 cursos-horario");
  });

  it("concuerda con el número: 1 categoría, el otro", () => {
    expect(visible).not.toContain("1 categorías");
    expect(visible).toContain("0 de 1 categoría");
    expect(visible).toContain("La categoría declarada en Tipo de curso o sesión no aparece en la base");
    expect(visible).toContain("Ninguna de las 4 categorías declaradas en Tipo de docente aparece en la base");
    expect(visible).toContain("El otro sí.");
    expect(visible).not.toContain("Los otros 1");
  });

  it("las categorías ausentes se leen como texto, no como claves", () => {
    expect(visible).toContain("Docente contratado contratado");
    expect(visible).not.toContain("docente_contratado_contratado");
  });
});
