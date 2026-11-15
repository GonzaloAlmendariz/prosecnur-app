/**
 * Oleada 3b, 5.9: Variables en grilla de tarjetas y Filtros de corte en su
 * propio panel, después del mapeo.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraWorkspace } from "../../../../../api/client";
import { DefVariablesTab } from "../DefVariablesTab";

const vacio = {
  version: 2,
  frame_mode: "sin_definir",
  marco_disponible: "",
  fuente_marco: "",
  unidad_observacion: "",
  unidad_muestreo: "",
  variables_control: [],
  escenarios: [],
  notas_diseno: "",
} as unknown as CalcMuestraWorkspace;

const conColumnas = {
  ...vacio,
  source_mode: "base_madre",
  source_bindings: [
    {
      id: "base-1",
      role: "base_madre",
      label: "Base madre",
      sheet_name: "MATRICULADO",
      sheet_diagnostics: [
        { name: "MATRICULADO", columns_sample: ["COD_ALUMNO", "UNIDAD", "SEXO", "CURSO", "HORARIO"] },
      ],
    },
  ],
  variable_mappings: [{ role: "student_id", column: "COD_ALUMNO", label: "Identificador de estudiante", required: true }],
} as unknown as CalcMuestraWorkspace;

function render(workspace: CalcMuestraWorkspace) {
  return renderToStaticMarkup(
    <DefVariablesTab workspace={workspace} aulasState={null} onWorkspace={() => undefined} />,
  );
}

describe("Variables (5.9)", () => {
  it("sin columnas: grilla declarada, vacío dentro del panel y filtros después del mapeo", () => {
    const html = render(vacio);
    expect(html).toContain('class="cmv2-defi-variables"');
    expect(html).toContain("Sin columnas detectadas todavía");
    // o3b, 5: cada tarjeta mide su contenido.
    expect(html).toContain('data-qa-geometry-contract="intrinsic"');
    const mapeo = html.indexOf("Mapeo manual de columnas");
    const filtros = html.indexOf("Filtros de corte");
    expect(mapeo).toBeGreaterThan(-1);
    expect(filtros).toBeGreaterThan(mapeo);
    // El panel de filtros no vive dentro del panel del mapeo.
    const cierrePanel = html.lastIndexOf("</section>", filtros);
    expect(cierrePanel).toBeGreaterThan(mapeo);
  });

  it("con columnas: una tarjeta por rol en dos grupos, rótulos sin versalitas", () => {
    const html = render(conColumnas);
    expect(html).not.toContain("Sin columnas detectadas todavía");
    expect(html).toContain("<h4>Variables del estudiante</h4>");
    expect(html).toContain("<h4>Variables del curso-horario</h4>");
    expect(html.match(/class="cmv2-defi-var-grid/g)?.length).toBe(2);
    expect(html).toContain(">Requerida<");
    expect(html).toContain(">Opcional<");
    expect(html).not.toContain(">requerida<");
  });
});
