// @vitest-environment happy-dom
/**
 * Checklist datos aulas 2026-11-15, ítem 3 (Fuentes): la tarjeta "Fuente
 * opcional: estudio anterior" dice qué habilita el archivo y qué pasa sin él.
 *
 * Verificado en el código (2026-11-15):
 * - subirlo agrega o reemplaza el estudio de referencia de Histórico
 *   (POST /api/calc-muestra/asistencia-referencia, router_calc_muestra.R);
 * - al construir el marco, la tasa de efectividad por facultad se sella desde
 *   Histórico (`calc_muestra_aulas_sellar_efectividad`); sin estudios rige la
 *   calibración embebida, medida en otro estudio
 *   (`.cm_efectividad_calibracion`);
 * - Histórico lee meta y cumplimiento del estudio y el ranking de los
 *   cursos-horario que mejor rindieron (RankingDesempenoCard).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { CalcMuestraWorkspace } from "../../../../../api/client";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { useHistoricoStore } from "../../historico/historicoStore";
import { historicoCrudo } from "../../historico/__tests__/historicoFixture";
import { DefBasesTab } from "../DefBasesTab";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = {
  version: 2,
  frame_mode: "sin_definir",
  source_mode: "dos_bases",
} as unknown as CalcMuestraWorkspace;

function panelOpcional(workspace: CalcMuestraWorkspace = base): string {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(
    <DefBasesTab
      workspace={workspace}
      aulasState={null}
      referencia={null}
      onWorkspace={() => undefined}
      onSourceUpload={() => undefined}
      onSourceBuild={() => undefined}
      onReferenceSheetChange={() => undefined}
      uploadingSourceId={null}
    />,
  ));
  const html = c.innerHTML;
  const inicio = html.indexOf("Fuente opcional: estudio anterior");
  expect(inicio).toBeGreaterThan(-1);
  return html.slice(inicio, html.indexOf("Solicitud de la base", inicio));
}

afterEach(() => {
  useHistoricoStore.setState({ historico: null, consultado: false });
});

describe("Fuente opcional: estudio anterior (datos aulas, 3)", () => {
  it("dice qué habilita: tasa de efectividad, Histórico y ranking", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    const panel = panelOpcional();
    expect(panel).toContain("Tasa de efectividad");
    expect(panel).toContain("Histórico");
    expect(panel).toContain("ranking de los cursos-horario que mejor rindieron");
    expect(panel).not.toContain("Su lectura está en Histórico.");
    // Lo que el archivo no hace: no entra al marco ni contradice el cálculo.
    expect(panel).not.toContain("ni modifica el número de cursos-horario");
  });

  it("sin estudio cargado dice qué pasa sin él", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    expect(panelOpcional()).toContain("Sin este archivo");
  });

  it("sin archivo y sin tasa declarada, la tasa sale de otro estudio", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    expect(panelOpcional()).toContain("Sin este archivo, el cálculo usa una tasa medida en otro estudio y Histórico queda vacío.");
  });

  it("sin archivo y con tasa única declarada, dice que rige esa tasa", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    const conTasa = { ...base, aulas_config: { efectividad: { fuente: "tau_global", tau: 0.53 } } } as unknown as CalcMuestraWorkspace;
    const panel = panelOpcional(conTasa);
    expect(panel).toContain("Sin este archivo, el cálculo usa la tasa única que declaró el estudio (53 %) y Histórico queda vacío.");
    expect(panel).not.toContain("otro estudio");
  });

  it("con estudios en Histórico no anuncia lo que pasa sin él", () => {
    useHistoricoStore.setState({ historico: normalizeCalcMuestraHistorico(historicoCrudo()), consultado: true });
    expect(panelOpcional()).not.toContain("Sin este archivo");
  });
});
