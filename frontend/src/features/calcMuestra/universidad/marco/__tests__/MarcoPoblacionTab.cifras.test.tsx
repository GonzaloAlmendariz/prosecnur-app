/**
 * Oleada 3b, ítem 2 (C5): las cifras de Población.
 *
 * En el QA de HSVG2026 el flujo mostraba Universo, Solo pregrado, Matrícula
 * regular y Edad ≥ 18 todos en 29,083 y no tenía la caja de la población
 * objetivo (21,362). La causa estaba en el motor: con criterios de alumno
 * declarados los filtros heredados llegan apagados y el embudo contaba con
 * ellos. Un marco guardado antes del arreglo conserva ese embudo, así que la
 * pantalla no puede enseñar sus pasos intermedios como si recortaran.
 *
 * Además: "Cuotas sexo" decía "M" (código crudo), faltaban las cifras de
 * hombres en tres barras y el eje de ciclo salía con decimales.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraComponente, CalcMuestraWorkspace } from "../../../../../api/client";
import { MarcoPoblacionTab } from "../MarcoPoblacionTab";

const workspace = { version: 2, variable_mappings: [], aulas_config: {} } as unknown as CalcMuestraWorkspace;
const totalComp = { actor_id: "total", marco: { marco_validado: 0, estratos: [] } } as unknown as CalcMuestraComponente;

const PASOS_VIEJOS = [
  { id: "universo", label: "Todos los registros de estudiante", conteo: 29083, excluidos: 0 },
  { id: "pregrado", label: "Solo pregrado", conteo: 29083, excluidos: 0 },
  { id: "regular", label: "Condición regular", conteo: 29083, excluidos: 0 },
  { id: "mayor-edad", label: "Con 18 años o más", conteo: 29083, excluidos: 0 },
];

const cruce = (fac: string, sexo: string, count: number) => ({
  primary_role: "faculty", primary_label: "Facultad", primary_raw: fac,
  secondary_role: "sex", secondary_label: "Sexo", secondary_raw: sexo,
  source_role: "base_madre", count, unit_label: "estudiantes",
});
const ciclo = (fac: string, nivel: string, count: number) => ({
  primary_role: "faculty", primary_label: "Facultad", primary_raw: fac,
  secondary_role: "level", secondary_label: "Ciclo", secondary_raw: nivel,
  source_role: "base_madre", count, unit_label: "estudiantes",
});

function estado(embudo: unknown[], suiteActiva: boolean, extra: Record<string, unknown> = {}): CalcMuestraAulasState {
  return {
    frame: {
      schema: "calc_muestra_aulas_frame_v1",
      frame_hash: "lineaB-poblacion",
      // Con cursos-horario en el marco y sin filas de población en memoria (un
      // .pulso guardado), el gráfico se rotulaba "en cursos-horario válidos".
      aula_frame: [{ classroom_id: "A1", included: true, eligible_n: 30, faculty: "Hugo", sex_top_1: "F", sex_top_1_n: 20 }],
      warnings: [],
      audit: [
        { metric: "input_rows", value: 136284 },
        { metric: "eligible_student_rows", value: 106013 },
        { metric: "population_n", value: 21362 },
      ],
      criterios_alumno_report: { activa: suiteActiva, filas_total: 136284, criterios: {} },
      category_profiles: [
        { role: "sex", label: "Sexo", source_role: "base_madre", column: "Sexo", raw: "M", count: 10826, unit_label: "estudiantes" },
        { role: "sex", label: "Sexo", source_role: "base_madre", column: "Sexo", raw: "F", count: 10536, unit_label: "estudiantes" },
      ],
      population_cross_profiles: [
        cruce("Karina E Karina", "M", 3385), cruce("Karina E Karina", "F", 1127),
        cruce("Hugo", "M", 39), cruce("Hugo", "F", 158),
        ciclo("Hugo", "5.0", 20), ciclo("Hugo", "12.0", 9),
      ],
      perfil: {
        schema: "calc_muestra_aulas_perfil_v1", poblacion_n: 21362, universo: 29083,
        embudo_alumno: embudo, embudo_aula: [], facultades: [], sexo_labels: ["M", "F"],
      },
      ...extra,
    },
  } as unknown as CalcMuestraAulasState;
}

function texto(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

describe("Población: flujo del universo a la población objetivo", () => {
  it("marco guardado con el embudo viejo y criterios de alumno: no enseña pasos que no recortan y llega a 21,362", () => {
    const html = renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(PASOS_VIEJOS, true)} />,
    );
    const visible = texto(html);
    expect(visible).toContain("Población objetivo");
    expect(visible).toContain("21,362");
    expect(visible).not.toContain("Solo pregrado");
    expect(html).toContain('data-etapas="2"');
  });

  it("embudo del motor con la población objetivo: cinco cajas, la última con 21,362", () => {
    const pasos = [
      { id: "universo", label: "Universo", conteo: 29083, excluidos: 0 },
      { id: "pregrado", label: "Solo pregrado", conteo: 27000, excluidos: 2083 },
      { id: "regular", label: "Matrícula regular", conteo: 25000, excluidos: 2000 },
      { id: "mayor-edad", label: "Edad ≥ 18 años", conteo: 24000, excluidos: 1000 },
      { id: "poblacion", label: "Población objetivo", conteo: 21362, excluidos: 2638 },
    ];
    const html = renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(pasos, true)} />,
    );
    expect(html).toContain('data-etapas="5"');
    expect(texto(html)).toContain("Población objetivo 21,362");
  });

  it("sin criterios de alumno el embudo viejo se completa con la población objetivo", () => {
    const html = renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(PASOS_VIEJOS, false)} />,
    );
    expect(html).toContain('data-etapas="5"');
    expect(texto(html)).toContain("Población objetivo 21,362");
  });
});

describe("Población: lecturas y gráficos", () => {
  const html = renderToStaticMarkup(
    <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(PASOS_VIEJOS, true)} />,
  );
  const visible = texto(html);

  it("el sexo predominante se nombra con su etiqueta, no con el código", () => {
    expect(visible).toContain("Sexo predominante");
    expect(visible).toContain("Hombres");
    expect(visible).not.toContain("Cuotas sexo");
  });

  it("la barra de hombres de una facultad con 20 % muestra su porcentaje", () => {
    // Hugo: 39 hombres de 197 (20 %). Antes la cifra se ocultaba bajo el 30 %.
    const hugo = html.slice(html.indexOf('title="Hugo">Hugo<'));
    const segmento = hugo.slice(0, hugo.indexOf("</strong>"));
    expect(segmento).toContain("20 %");
    expect(segmento).not.toMatch(/class="is-label-hidden"[^>]*title="[^"]*20 %/);
  });

  it("el gráfico nombra la base que dibuja: estudiantes únicos elegibles", () => {
    expect(visible).toContain("estudiantes únicos elegibles");
    expect(visible).not.toContain("alumnos elegibles en cursos-horario válidos");
  });

  it("el eje de ciclo va en enteros", () => {
    expect(visible).not.toMatch(/\b5\.0\b|\b12\.0\b/);
    expect(html).toMatch(/>5</);
    expect(html).toMatch(/>12</);
  });
});

/**
 * Ronda 2 del revisor metodológico.
 */
describe("Población: ronda 2 del revisor", () => {
  const pasosNuevos = [
    { id: "universo", label: "Universo", conteo: 29083, excluidos: 0 },
    { id: "pregrado", label: "Formación: Pregrado y Posgrado", conteo: 29000, excluidos: 83 },
    { id: "poblacion", label: "Población objetivo", conteo: 21362, excluidos: 7638 },
  ];

  it("I3: un marco guardado sin el paso de la población objetivo pide reconstruir", () => {
    const viejo = texto(renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(PASOS_VIEJOS, false)} />,
    ));
    expect(viejo).toContain("Reconstruye el marco para ver cuánto recorta cada criterio");
    const nuevo = texto(renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(pasosNuevos, false)} />,
    ));
    expect(nuevo).not.toContain("Reconstruye el marco para ver cuánto recorta cada criterio");
  });

  it("B1: la suite activa solo por criterios de aula también descarta los pasos heredados de un marco viejo", () => {
    const html = renderToStaticMarkup(
      <MarcoPoblacionTab
        workspace={workspace}
        totalComp={totalComp}
        aulasState={estado(PASOS_VIEJOS, false, { criterios_seleccion: { minEligible: { threshold: 1 } } })}
      />,
    );
    expect(html).toContain('data-etapas="2"');
    expect(texto(html)).not.toContain("Solo pregrado");
  });

  it("I1: el rótulo del motor manda; el mapa fijo no lo pisa", () => {
    const visible = texto(renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(pasosNuevos, false)} />,
    ));
    expect(visible).toContain("Formación: Pregrado y Posgrado");
    expect(visible).not.toContain("Solo pregrado");
  });

  it("M3: sexo predominante sobre la población objetivo y porcentaje con espacio", () => {
    const visible = texto(renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={totalComp} aulasState={estado(pasosNuevos, false)} />,
    ));
    expect(visible).toContain("50.7 % de la población objetivo");
    // Las cifras de la pestaña (lecturas y barras), no el respaldo metodológico.
    expect(visible).not.toMatch(/\b(77\.8|79\.8|50\.7|75|25|20|51|49)%/);
  });

  it("M4: la población objetivo sale del perfil o del audit, no del máximo con el marco validado", () => {
    const inflado = { actor_id: "total", marco: { marco_validado: 99999, universo_bruto: 99999, estratos: [] } } as unknown as CalcMuestraComponente;
    const visible = texto(renderToStaticMarkup(
      <MarcoPoblacionTab workspace={workspace} totalComp={inflado} aulasState={estado(PASOS_VIEJOS, false)} />,
    ));
    expect(visible).toContain("Población objetivo 21,362");
    expect(visible).not.toContain("99,999");
  });
});
