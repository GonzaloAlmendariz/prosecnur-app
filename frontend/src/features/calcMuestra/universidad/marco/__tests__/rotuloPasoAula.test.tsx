/**
 * Oleada 3b, ítem 4: el embudo de Cursos-horario sin punto medio, sin código
 * interno y con la base de cada cifra dicha.
 *
 * En el QA de HSVG2026: "MODALIDAD · TODAS", "C8 · MISMA FACULTAD DEL CURSO ≥
 * 70%", "Facultad del curso: sólo 16 facultad(es) del estudio" con 15
 * facultades en la población (la 16.ª está declarada en el criterio y tiene 2
 * cursos-horario y ningún elegible), y "Elegibles por curso-horario, sobre
 * 4,343 cursos-horario detectados" junto a "de 5,263 detectados".
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { MarcoAulasTab } from "../MarcoAulasTab";
import { rotuloPasoAula } from "../rotuloPasoAula";

describe("rotuloPasoAula", () => {
  it("cambia el punto medio por dos puntos y baja el resumen", () => {
    expect(rotuloPasoAula("Modalidad · Todas")).toBe("Modalidad: todas");
    expect(rotuloPasoAula("Tipo de docente · Docente contratado y docente ordinario"))
      .toBe("Tipo de docente: Docente contratado y docente ordinario");
    expect(rotuloPasoAula("Elegibles · general ≥ 15; 3 excepciones por facultad · 10–20"))
      .toBe("Elegibles: general ≥ 15; 3 excepciones por facultad, 10–20");
  });

  it("quita el código interno del criterio", () => {
    expect(rotuloPasoAula("c8 · Misma facultad del curso ≥ 70%")).toBe("Misma facultad del curso ≥ 70 %");
    expect(rotuloPasoAula("c7 · Prevalencia ≥ 80%")).toBe("Prevalencia ≥ 80 %");
  });

  it("separa el signo de porcentaje en rótulos guardados con el formato viejo", () => {
    expect(rotuloPasoAula("Mismo nivel del curso ≥ 75%")).toBe("Mismo nivel del curso ≥ 75 %");
    expect(rotuloPasoAula("Prevalencia ≥ 80 %")).toBe("Prevalencia ≥ 80 %");
  });

  it("nombra la base del recorte por facultad del curso, con concordancia", () => {
    expect(rotuloPasoAula("Facultad del curso: sólo 16 facultad(es) del estudio"))
      .toBe("Facultad del curso entre las 16 facultades declaradas");
    expect(rotuloPasoAula("Facultad del curso: sólo 1 facultad(es) del estudio"))
      .toBe("Facultad del curso en la facultad declarada");
  });

  it("deja igual lo que ya está bien", () => {
    expect(rotuloPasoAula("Con 15 o más alumnos elegibles")).toBe("Con 15 o más alumnos elegibles");
    expect(rotuloPasoAula("Cursos-horario únicos")).toBe("Cursos-horario únicos");
  });
});

describe("Cursos-horario: rótulos y denominadores en pantalla", () => {
  const workspace = { version: 2, variable_mappings: [], aulas_config: { min_elegibles_aula: 15 } } as unknown as CalcMuestraWorkspace;
  const aulasState = {
    frame: {
      schema: "calc_muestra_aulas_frame_v1",
      frame_hash: "lineaB-cursos",
      aula_frame: [
        { classroom_id: "A", included: true, eligible_n: 30, faculty: "F1" },
        { classroom_id: "B", included: false, eligible_n: 4, faculty: "F1" },
        { classroom_id: "C", included: false, eligible_n: 0, faculty: "F2" },
      ],
      audit: [],
      warnings: [],
      perfil: {
        schema: "calc_muestra_aulas_perfil_v1",
        universo: 34, poblacion_n: 34, aulas_totales: 3, marco_aulas: 1, sexo_labels: [],
        embudo_alumno: [],
        embudo_aula: [
          { id: "total", label: "Curso-horario únicos", conteo: 3, excluidos: 0 },
          { id: "faculty_curso", label: "Facultad del curso: sólo 16 facultad(es) del estudio", conteo: 3, excluidos: 0 },
          { id: "modality", label: "Modalidad · Todas", conteo: 3, excluidos: 0 },
          { id: "c8_facultad", label: "c8 · Misma facultad del curso ≥ 70%", conteo: 1, excluidos: 2 },
        ],
        facultades: [],
        cobertura: { elegibles: 34, alcanzables: 30, pct: 0.88 },
      },
    },
  } as unknown as CalcMuestraAulasState;
  const html = renderToStaticMarkup(<MarcoAulasTab workspace={workspace} aulasState={aulasState} onWorkspace={() => {}} />);
  const visible = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("sin punto medio ni código interno en el embudo", () => {
    expect(visible).not.toContain("·");
    expect(visible).not.toMatch(/\bc8\b/i);
    expect(visible).not.toContain("facultad(es)");
  });

  it("el histograma dice que su base son los cursos-horario con elegibles", () => {
    expect(visible).toContain("sobre 2 cursos-horario de la base con alumnos elegibles");
    expect(visible).not.toContain("cursos-horario detectados");
  });
});
