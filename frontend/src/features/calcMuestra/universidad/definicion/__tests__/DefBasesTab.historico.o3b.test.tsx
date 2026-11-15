// @vitest-environment happy-dom
/**
 * Checklist QA aulas o3b, ítem 7 (Fuentes):
 * - la fila del estudio anterior lee la misma fuente que la pestaña Histórico:
 *   con estudios cargados allí no dice "pendiente";
 * - el aviso del modo con dos bases no nombra archivos ni hojas concretas.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { CalcMuestraWorkspace } from "../../../../../api/client";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { useHistoricoStore } from "../../historico/historicoStore";
import { historicoCrudo } from "../../historico/__tests__/historicoFixture";
import { DefBasesTab } from "../DefBasesTab";

const base = {
  version: 2,
  frame_mode: "sin_definir",
  marco_disponible: "",
  fuente_marco: "",
  unidad_observacion: "",
  unidad_muestreo: "",
  variables_control: [],
  escenarios: [],
  notas_diseno: "",
  source_mode: "dos_bases",
} as unknown as CalcMuestraWorkspace;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Render real (no SSR): zustand 5 sirve el estado inicial en el servidor. */
function render(workspace: CalcMuestraWorkspace): string {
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
  return c.innerHTML;
}

function filaReferencia(html: string): string {
  const inicio = html.indexOf("Referencia histórica de asistencia");
  expect(inicio).toBeGreaterThan(-1);
  return html.slice(inicio, html.indexOf("</article>", inicio));
}

afterEach(() => {
  useHistoricoStore.setState({ historico: null, consultado: false });
});

describe("Fuentes, estudio anterior y aviso de dos bases (o3b, 7)", () => {
  it("con dos estudios en Histórico la fila no está pendiente y dice cuántos hay", () => {
    useHistoricoStore.setState({ historico: normalizeCalcMuestraHistorico(historicoCrudo()), consultado: true });
    const fila = filaReferencia(render(base));
    expect(fila).not.toContain(">Pendiente<");
    expect(fila).toContain(">Listo<");
    expect(fila).toContain("2 estudios en Histórico");
  });

  it("sin estudios en Histórico sigue pendiente", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    const fila = filaReferencia(render(base));
    expect(fila).toContain(">Pendiente<");
  });

  it("el aviso del modo con dos bases no nombra un año, un archivo ni una hoja", () => {
    const ws = {
      ...base,
      source_bindings: [
        { id: "e", role: "estudiantes", label: "Base principal de matrícula", sheet_name: "MATRICULA_2031" },
        { id: "c", role: "catalogo_curso_horario", label: "Catálogo de cursos y horarios", sheet_name: "HORARIOS_2031" },
      ],
    } as unknown as CalcMuestraWorkspace;
    const html = render(ws);
    const aviso = html.slice(html.indexOf("hoja de inscripciones") - 400, html.indexOf("hoja de inscripciones") + 200);
    expect(aviso).toContain("hoja de inscripciones");
    for (const vetado of ["2025", "MATRICULADO", "CURSO Y HORARIO"]) expect(aviso).not.toContain(vetado);
  });
});
