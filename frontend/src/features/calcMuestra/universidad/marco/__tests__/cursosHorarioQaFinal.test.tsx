/**
 * QA final de aulas, ítem 3: Cursos-horario.
 *
 * Medido en hsvg2026 reconstruido con 197 titulares:
 * - "×85.4, cursos-horario válidos / 30 titulares": el 30 salía del selector
 *   guardado dentro del marco (el valor con que se construyó), no del cálculo.
 * - "Curso-horario únicos" en la primera caja del embudo.
 * - El histograma y los grupos cuentan toda la base (4,343 con elegibles,
 *   2,943 con 15 o más), el embudo cuenta después de la facultad del curso
 *   (2,934): son conjuntos distintos y la pantalla los nombraba igual.
 * - Sexo por curso-horario con 40 filas en una caja con scroll propio.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { MarcoAulasCapacidad } from "../marcoCards";
import { CursosHorarioSexo } from "../CursosHorarioSexo";
import { MarcoAulasTab } from "../MarcoAulasTab";
import { rotuloPasoAula } from "../rotuloPasoAula";

const AULA_FRAME = Array.from({ length: 12 }, (_, i) => ({
  classroom_id: `CH${i}`,
  faculty: "F1",
  included: i < 6,
  eligible_n: 10 + i * 3,
  sex_male: 5 + i,
  sex_female: 5,
}));

function frame(nAulasConstruccion: number) {
  return {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "qa",
    config: { selector: { n_aulas: nAulasConstruccion } },
    aula_frame: AULA_FRAME,
    audit: [],
    warnings: [],
  } as unknown as CalcMuestraAulasState["frame"];
}

function workspace(nAulas?: number): CalcMuestraWorkspace {
  return {
    version: 2,
    aulas_config: { min_elegibles_aula: 15, ...(nAulas != null ? { n_aulas: nAulas } : {}) },
  } as unknown as CalcMuestraWorkspace;
}

describe("Capacidad del marco", () => {
  it("la profundidad divide por los titulares del cálculo vigente, no por el selector del marco", () => {
    const html = renderToStaticMarkup(<MarcoAulasCapacidad frame={frame(30)} workspace={workspace(3)} />);
    expect(html).toContain("cursos-horario válidos / 3 titulares");
    expect(html).not.toContain("/ 30 titulares");
    expect(html).toContain("×2.0");
  });

  it("sin cálculo no inventa titulares con el valor de construcción", () => {
    const html = renderToStaticMarkup(<MarcoAulasCapacidad frame={frame(30)} workspace={workspace()} />);
    expect(html).not.toContain("30 titulares");
    expect(html).toContain("cursos-horario disponibles antes de seleccionar");
  });
});

describe("embudo y tamaño de los cursos-horario", () => {
  it("la primera caja concuerda en número", () => {
    expect(rotuloPasoAula("Curso-horario únicos")).toBe("Cursos-horario únicos");
  });

  it("el histograma y los grupos dicen que cuentan toda la base", () => {
    const html = renderToStaticMarkup(
      <MarcoAulasTab workspace={workspace(3)} aulasState={{ frame: frame(30) } as unknown as CalcMuestraAulasState} onWorkspace={() => {}} />,
    );
    expect(html).toContain("cursos-horario de la base con alumnos elegibles");
  });
});

describe("Sexo por curso-horario", () => {
  it("muestra una lista corta sin caja con scroll y ofrece ver todos", () => {
    const html = renderToStaticMarkup(<CursosHorarioSexo frame={frame(30)} workspace={workspace(3)} />);
    expect((html.match(/class="cmv2-ch-sexo-row"/g) ?? []).length).toBe(8);
    expect(html).not.toContain("cmv2-ch-sexo-scroll");
    expect(html).toContain("Ver todos");
    expect(html).toContain("8 de 12 cursos-horario");
  });
});
