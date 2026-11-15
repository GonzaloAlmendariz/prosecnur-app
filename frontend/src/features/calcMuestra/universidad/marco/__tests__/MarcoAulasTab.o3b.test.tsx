/**
 * Oleada 3b, 5.14: Marco, Cursos-horario en el orden de la maqueta. Cabecera
 * con cifras y flujo; una fila de tres paneles (tamaño, capacidad y grupos de
 * tamaño con su barra por grupo); sexo por curso-horario; particularidades al
 * final.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type {
  CalcMuestraAulasState,
  CalcMuestraWorkspace,
  CalcMuestraWorkspaceAulasSizeGroup,
} from "../../../../../api/client";
import { MarcoAulasTab } from "../MarcoAulasTab";
import { marcoConteoGruposTamano } from "../marcoCards";

const GRUPOS: CalcMuestraWorkspaceAulasSizeGroup[] = [
  { id: "G1", label: "G1", min: 15, max: 20, descripcion: "" },
  { id: "G2", label: "G2", min: 21, max: 30, descripcion: "" },
  { id: "G3", label: "G3", min: 31, max: null, descripcion: "" },
];

function workspace(usar: boolean): CalcMuestraWorkspace {
  return {
    version: 2,
    unidad_observacion: "estudiante",
    unidad_muestreo: "curso-horario",
    variables_control: [],
    escenarios: [],
    aulas_config: { min_elegibles_aula: 15, usar_grupos_tamano: usar, grupos_tamano: GRUPOS },
  } as unknown as CalcMuestraWorkspace;
}

// 6 cursos-horario detectados: 2 en G1, 1 en G2, 2 en G3, 1 bajo el primer rango (8 elegibles).
const AULA_FRAME = [
  { classroom_id: "A", faculty: "F1", included: true, eligible_n: 16, sex_male: 8, sex_female: 8 },
  { classroom_id: "B", faculty: "F1", included: true, eligible_n: 19, sex_male: 9, sex_female: 10 },
  { classroom_id: "C", faculty: "F1", included: true, eligible_n: 25, sex_male: 12, sex_female: 13 },
  { classroom_id: "D", faculty: "F2", included: true, eligible_n: 35, sex_male: 15, sex_female: 20 },
  { classroom_id: "E", faculty: "F2", included: false, eligible_n: 52, sex_male: 30, sex_female: 22 },
  { classroom_id: "F", faculty: "F2", included: false, eligible_n: 8, sex_male: 4, sex_female: 4 },
];

const estado = { frame: { schema: "calc_muestra_aulas_frame_v1", frame_hash: "o3b", aula_frame: AULA_FRAME, audit: [], warnings: [] } } as unknown as CalcMuestraAulasState;

describe("Marco, Cursos-horario (5.14)", () => {
  it("cuenta los cursos-horario de aula_frame por grupo con la base del histograma", () => {
    const conteo = marcoConteoGruposTamano(estado.frame, workspace(true), GRUPOS);
    expect(conteo).toEqual({ porGrupo: { G1: 2, G2: 1, G3: 2 }, total: 6, fuera: 1 });
  });

  it("ordena cabecera, fila de tres paneles y sexo; las particularidades ya no viven aquí", () => {
    const html = renderToStaticMarkup(<MarcoAulasTab workspace={workspace(true)} aulasState={estado} onWorkspace={() => {}} />);
    const cabecera = html.indexOf("De la matrícula elegible a las unidades que se pueden seleccionar");
    const fila = html.indexOf('data-qa-geometry-group="calc-muestra/marco-aulas-fila"');
    const tamano = html.indexOf("Tamaño de los cursos-horario");
    const capacidad = html.indexOf("Capacidad del marco");
    const grupos = html.indexOf("Grupos de tamaño</h3>");
    const sexo = html.indexOf("Sexo por curso-horario");
    expect(cabecera).toBeGreaterThan(-1);
    expect([cabecera, fila, tamano, capacidad, grupos, sexo]).toEqual(
      [cabecera, fila, tamano, capacidad, grupos, sexo].slice().sort((a, b) => a - b),
    );
    expect(sexo).toBeGreaterThan(grupos);
    // 2026-11-15: se mudaron a Cursos-horario: criterios + radiografía (Ajuste
    // fino), donde excluir una queda en borrador hasta confirmar.
    expect(html).not.toContain("Particularidades del marco");
    const tramoFila = html.slice(fila, sexo);
    expect(tramoFila).toContain('data-qa-geometry-contract="equal"');
    expect(tramoFila.match(/data-qa-geometry-member/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("los grupos llevan su barra con la cifra a la derecha y la base declarada", () => {
    const html = renderToStaticMarkup(<MarcoAulasTab workspace={workspace(true)} aulasState={estado} onWorkspace={() => {}} />);
    const editor = html.slice(html.indexOf('class="cmv2-ch-grupos"'));
    expect(editor.match(/class="cmv2-ch-grupos-barra"/g)).toHaveLength(3);
    expect(editor).toMatch(/cmv2-ch-grupos-barra"[^]*?<\/span><span class="cmv2-ch-grupos-n">2/);
    expect(editor).toContain("6 cursos-horario de la base con alumnos elegibles, 1 fuera de los grupos");
    expect(editor).toContain("Usar grupos de tamaño");
    expect(editor).toContain("Desde");
    expect(html).toContain("Elegibles por curso-horario, sobre 6 cursos-horario de la base con alumnos elegibles");
  });

  it("con el switch apagado las barras siguen y el rango no se edita", () => {
    const html = renderToStaticMarkup(<MarcoAulasTab workspace={workspace(false)} aulasState={estado} onWorkspace={() => {}} />);
    const editor = html.slice(html.indexOf('class="cmv2-ch-grupos"'));
    expect(editor.match(/class="cmv2-ch-grupos-barra"/g)).toHaveLength(3);
    expect(editor).not.toContain("Desde");
    expect(editor).not.toContain("Agregar grupo");
  });
});
