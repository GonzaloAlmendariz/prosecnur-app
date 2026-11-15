/**
 * Oleada 3b, 5.12: Cursos-horario, criterios y radiografía. "Aplicar los
 * criterios" es un Panel que sigue siendo la barra sticky (F106); debajo, una
 * fila de tres paneles (Facultades que participan, Salud de los criterios,
 * Apagar una lista); después la sección por facultad como Panel con el selector
 * en su fila, y la matriz al final (ADR 0058). Sin las dos columnas
 * Información y Decisión (D20).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { CursosHorarioMarcoTab } from "../CursosHorarioMarcoTab";

const workspace = { version: 2, frame_mode: "opinion_universitaria", aulas_config: {} } as unknown as CalcMuestraWorkspace;

const aulasState = {
  frame: {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "o3b-radiografia",
    aula_frame: Array.from({ length: 4 }, (_, i) => ({ classroom_id: `CH-${i + 1}`, faculty: "PSICOLOGÍA", eligible_n: 30, included: true })),
    audit: [{ metric: "classroom_included_n", value: 4 }],
    warnings: [],
    criterios_catalogo: {
      schema: "calc_muestra_criterios_catalogo_v1",
      variables: [
        {
          id: "session_type",
          scope: "aula",
          label: "Tipo de sesión",
          kind: "flat",
          categories: [{ key: "teorico", label: "Teórico", aulas: 4, por_facultad: [{ facultad: "PSICOLOGÍA", ch: 4 }] }],
        },
      ],
    },
  },
} as unknown as CalcMuestraAulasState;

function render() {
  return renderToStaticMarkup(
    <CursosHorarioMarcoTab
      workspace={workspace}
      aulasState={aulasState}
      facultades={["PSICOLOGÍA"]}
      onWorkspace={() => {}}
      onReconstruir={() => {}}
      puedeReconstruir
    />,
  );
}

describe("Cursos-horario: criterios y radiografía (5.12)", () => {
  it("Aplicar los criterios es un Panel que conserva la barra sticky", () => {
    const html = render();
    const aplicar = html.indexOf("cmv2-chfp-aplicar");
    expect(aplicar).toBeGreaterThan(-1);
    const tramo = html.slice(html.lastIndexOf("<section", aplicar), html.indexOf("</section>", aplicar));
    expect(tramo).toContain("pulso-panel");
    expect(tramo).toContain("cmv2-chfp-apply");
    expect(tramo).toContain("Aplicar los criterios");
    expect(tramo).toContain("Calcular población y cursos-horario elegibles");
  });

  it("la fila de tres paneles va después de aplicar y antes de la sección por facultad", () => {
    const html = render();
    const aplicar = html.indexOf("Aplicar los criterios");
    const fila = html.indexOf('data-qa-geometry-group="calc-muestra/radiografia-fila"');
    const facultades = html.indexOf("Facultades que participan");
    const salud = html.indexOf("Salud de los criterios");
    const apagar = html.indexOf("Apagar una lista");
    expect(fila).toBeGreaterThan(aplicar);
    expect(facultades).toBeGreaterThan(fila);
    expect(salud).toBeGreaterThan(facultades);
    expect(apagar).toBeGreaterThan(salud);
    const tramo = html.slice(fila, apagar);
    expect(tramo).toContain('data-qa-geometry-contract="equal"');
    // Salud sin datos conserva su panel y su vacío (C2, C3).
    expect(html).toContain("Sin criterios de curso-horario evaluados");
  });

  it("Apagar una lista ya no vive dentro de los bloques de facultad", () => {
    const html = render();
    const bloques = html.indexOf('class="cmv2-chfp-bloques"');
    if (bloques > -1) {
      const finBloques = html.indexOf('class="cmv2-chfp-corte"', bloques);
      const tramo = html.slice(bloques, finBloques > -1 ? finBloques : undefined);
      expect(tramo).not.toContain("Apagar una lista");
    }
    const fuente = readFileSync(fileURLToPath(new URL("../CursosHorarioMarcoTab.tsx", import.meta.url)), "utf8");
    const fila = fuente.indexOf('className="cmv2-chfp-fila"');
    const bloquesFuente = fuente.indexOf('className="cmv2-chfp-bloques"');
    expect(fila).toBeGreaterThan(-1);
    expect(fuente.indexOf("<ExcluirEnBloqueCard")).toBeGreaterThan(fila);
    expect(fuente.indexOf("<ExcluirEnBloqueCard")).toBeLessThan(bloquesFuente);
    expect(fuente.match(/<ExcluirEnBloqueCard/g)).toHaveLength(1);
  });

  it("la sección por facultad es un Panel con el selector en su fila", () => {
    const fuente = readFileSync(fileURLToPath(new URL("../CursosHorarioMarcoTab.tsx", import.meta.url)), "utf8");
    const panel = fuente.indexOf('className="cmv2-chfp-por-facultad"');
    const selector = fuente.indexOf('className="cmv2-chfp-selector"');
    const decision = fuente.indexOf("<FacultadDecisionBloque");
    expect(panel).toBeGreaterThan(-1);
    expect(selector).toBeGreaterThan(panel);
    expect(decision).toBeGreaterThan(selector);
    expect(fuente).toContain('title="Por facultad, información y decisión"');
    expect(fuente).toContain("ordenadas por matrículas elegibles");
  });
});
