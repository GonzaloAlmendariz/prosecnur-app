/**
 * Oleada 3b, 5.11: Criterios del estudiante. La sección es un Panel con las
 * acciones (cambios sin confirmar, partir de un estudio anterior, calcular) en
 * su cabecera, los avisos de estado dentro, la grilla de criterios y, debajo,
 * cuánto recorta cada criterio.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { CriteriosMarcoTab } from "../CriteriosMarcoTab";

const workspace = {
  version: 2,
  unidad_observacion: "estudiante",
  unidad_muestreo: "curso-horario",
  variables_control: [],
  escenarios: [],
  aulas_config: { criterios_seleccion: { byVariable: {} } },
} as unknown as CalcMuestraWorkspace;

function estado(conCatalogo: boolean): CalcMuestraAulasState {
  return {
    frame: {
      schema: "calc_muestra_aulas_frame_v1",
      frame_hash: "o3b-criterios",
      aula_frame: [{ classroom_id: "CH-1", included: true, eligible_n: 30 }],
      audit: [{ metric: "eligible_student_rows", value: 700 }],
      warnings: [],
      criterios_catalogo: {
        variables: conCatalogo
          ? [
              {
                id: "formation",
                scope: "alumno",
                label: "Formación",
                kind: "flat",
                categories: [
                  { key: "pregrado", label: "PREGRADO", aulas: 900 },
                  { key: "maestria", label: "MAESTRIA", aulas: 100 },
                ],
              },
            ]
          : [],
      },
      criterios_alumno_report: {
        activa: true,
        filas_total: 1000,
        criterios: { formation: { layer: "marco", filas_pasan: 900, evaluable: true } },
      },
    },
  } as unknown as CalcMuestraAulasState;
}

function render(state: CalcMuestraAulasState) {
  return renderToStaticMarkup(
    <CriteriosMarcoTab
      workspace={workspace}
      aulasState={state}
      facultades={[]}
      onWorkspace={() => {}}
      onReconstruir={() => {}}
      puedeReconstruir
      scope="alumno"
    />,
  );
}

describe("Criterios del estudiante (5.11)", () => {
  it("las acciones viven en la cabecera del Panel de criterios", () => {
    const html = render(estado(true));
    const header = html.slice(html.indexOf('class="pulso-panel-header"'), html.indexOf('class="cmv2-crit-section"'));
    expect(header).toContain("Criterios de estudiante");
    expect(header).toContain("Calcular población y cursos-horario elegibles");
    expect(header).toContain('aria-label="Calcular población y cursos-horario elegibles"');
    // Sin borradores no hay chip de cambios.
    expect(header).not.toContain("sin confirmar");
    // La barra suelta de antes ya no se monta.
    expect(html).not.toContain('class="cmv2-crit-apply"');
  });

  it("el aviso de estado va dentro del Panel, antes de la grilla, y las mordidas después", () => {
    const html = render(estado(true));
    const panel = html.indexOf('class="pulso-panel pulso-panel--content cmv2-crit-panel"');
    const aviso = html.indexOf("cmv2-crit-draft-summary");
    const grilla = html.indexOf('data-qa-geometry-group="calc-muestra/criterios"');
    const mordidas = html.indexOf("Cuánto recorta cada criterio");
    expect(panel).toBeGreaterThan(-1);
    expect(aviso).toBeGreaterThan(panel);
    expect(grilla).toBeGreaterThan(aviso);
    expect(mordidas).toBeGreaterThan(grilla);
    expect(html).toContain("las mordidas se superponen, no se suman");
  });

  it("sin catálogo el Panel conserva la acción de calcular y su vacío dentro", () => {
    const html = render(estado(false));
    const panel = html.indexOf("cmv2-crit-panel");
    expect(panel).toBeGreaterThan(-1);
    expect(html.indexOf("Calcular población y cursos-horario elegibles")).toBeGreaterThan(panel);
    expect(html.indexOf("Aún no hay catálogo de categorías")).toBeGreaterThan(panel);
    expect(html).not.toContain("Cuánto recorta cada criterio");
  });
});
