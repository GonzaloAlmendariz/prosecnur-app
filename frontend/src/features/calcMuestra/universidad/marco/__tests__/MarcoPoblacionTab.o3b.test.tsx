/**
 * Oleada 3b, 5.13: Marco, Población. El flujo de cinco cajas del motor (D19)
 * con las lecturas rápidas debajo, en el mismo panel y sin cifra hero aparte;
 * después elegibles por facultad y, al final, facultad por ciclo.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraComponente, CalcMuestraWorkspace } from "../../../../../api/client";
import { MarcoPoblacionTab } from "../MarcoPoblacionTab";

const workspace = { version: 2, variable_mappings: [], aulas_config: {} } as unknown as CalcMuestraWorkspace;
const totalComp = { actor_id: "total", marco: { marco_validado: 0, estratos: [] } } as unknown as CalcMuestraComponente;

const PASOS = [
  { id: "universo", label: "Universo", conteo: 100, excluidos: 0 },
  { id: "pregrado", label: "Solo pregrado", conteo: 90, excluidos: 10 },
  { id: "regular", label: "Matrícula regular", conteo: 80, excluidos: 10 },
  { id: "mayor-edad", label: "Edad 18 o más", conteo: 75, excluidos: 5 },
  { id: "poblacion", label: "Población", conteo: 70, excluidos: 5 },
];

const estado = {
  frame: {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "o3b-poblacion",
    population: [
      { student_id: "1", faculty: "F1", sex: "Mujer", level: "1" },
      { student_id: "2", faculty: "F1", sex: "Hombre", level: "2" },
      { student_id: "3", faculty: "F2", sex: "Mujer", level: "1" },
    ],
    aula_frame: [],
    audit: [],
    warnings: [],
    perfil: { schema: "calc_muestra_aulas_perfil_v1", poblacion_n: 70, embudo_alumno: PASOS, embudo_aula: [], facultades: [] },
  },
} as unknown as CalcMuestraAulasState;

describe("Marco, Población (5.13)", () => {
  it("cinco cajas, lecturas debajo del flujo en el mismo panel y sin cifra hero", () => {
    const html = renderToStaticMarkup(<MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado} />);
    const titulo = html.indexOf("Del universo a la población objetivo</span>");
    const flujo = html.indexOf('data-qa-geometry-group="calc-muestra/marco-poblacion-flujo"');
    const cifras = html.indexOf('class="cmv2-marco-flujo-cifras"');
    const elegibilidad = html.indexOf("Elegibilidad");
    const graficos = html.indexOf('data-qa-geometry-group="calc-muestra/marco-poblacion-graficos"');
    expect(titulo).toBeGreaterThan(-1);
    expect(flujo).toBeGreaterThan(titulo);
    expect(cifras).toBeGreaterThan(flujo);
    expect(elegibilidad).toBeGreaterThan(cifras);
    expect(graficos).toBeGreaterThan(elegibilidad);
    expect(html).toContain('data-etapas="5"');
    expect(html).not.toContain("flujo-result-connector");
    expect(html).not.toContain('class="cmv2-uni-cifra"');
  });

  it("elegibles por facultad antes que facultad por ciclo, sin el rótulo Estructura por controles", () => {
    const html = renderToStaticMarkup(<MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado} />);
    const facultad = html.indexOf("por facultad");
    const ciclo = html.indexOf("Facultad por ciclo");
    expect(facultad).toBeGreaterThan(-1);
    expect(ciclo).toBeGreaterThan(facultad);
    expect(html).not.toContain("Estructura por controles");
  });

  it("sin marco: el flujo queda y las lecturas no se pintan", () => {
    const html = renderToStaticMarkup(<MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={null} />);
    expect(html).toContain("Del universo a la población objetivo");
    expect(html).not.toContain("cmv2-marco-flujo-cifras");
    expect(html).toContain("La población aparece al construir el marco");
  });
});
