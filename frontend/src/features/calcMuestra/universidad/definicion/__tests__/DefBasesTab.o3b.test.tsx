/**
 * Oleada 3b, 5.7: Fuentes en filas. Escenario de datos y bases declaradas con
 * chips y acción; fuente opcional y solicitud en una fila; "Del archivo al
 * marco". Se conservan la subida, el selector de hoja y el bloqueo del
 * catálogo mientras falta la base principal.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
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
} as unknown as CalcMuestraWorkspace;

function render(workspace: CalcMuestraWorkspace, aulasState: CalcMuestraAulasState | null = null) {
  return renderToStaticMarkup(
    <DefBasesTab
      workspace={workspace}
      aulasState={aulasState}
      referencia={null}
      onWorkspace={() => undefined}
      onSourceUpload={() => undefined}
      onSourceBuild={() => undefined}
      onReferenceSheetChange={() => undefined}
      uploadingSourceId={null}
    />,
  );
}

describe("Fuentes (5.7)", () => {
  it("sin archivos: filas de escenario y de bases, subir habilitado, catálogo en espera", () => {
    const html = render({ ...base, source_mode: "dos_bases" } as CalcMuestraWorkspace);
    expect(html).toContain("Escenario de datos");
    expect(html).toContain("Una base principal");
    expect(html).toContain("Base y catálogo");
    expect(html).toContain("Se unen por curso y horario");
    expect(html).toContain("¿Ya tienes una selección trabajada? Léela sin reconstruir el marco");
    expect(html).toContain("Bases declaradas");
    expect(html.match(/class="cmv2-fuente-fila"/g)?.length).toBeGreaterThanOrEqual(3);
    // El catálogo queda en espera hasta que llegue la base principal.
    expect(html).toContain('data-espera="true"');
    expect(html).toContain("Disponible después de cargar la base principal.");
    expect(html).toContain(">Subir archivo<");
    expect(html).toContain("Fuente opcional: estudio anterior");
    expect(html).toContain("Tasa de efectividad");
    expect(html).toContain("Solicitud de la base");
    expect(html).toContain("Excel con los criterios de entrega y las columnas que la base debe traer en cada hoja");
    expect(html).toContain("Del archivo al marco");
    expect(html).toContain("Ningún Excel cargado");
    expect(html).toContain("Construir marco");
    expect(html).not.toContain("Compatible:");
  });

  it("con la base cargada: chips de archivo, hoja elegible, compatibilidad y cifras del motor", () => {
    const ws = {
      ...base,
      source_mode: "base_madre",
      source_bindings: [
        {
          id: "src-base-madre",
          role: "base_madre",
          label: "Base principal de matrícula",
          file_id: "f-1",
          file_name: "matricula_2026_2.xlsx",
          sheet_name: "MATRICULADO",
          available_sheets: ["MATRICULADO", "CURSO Y HORARIO"],
          sheet_diagnostics: [
            {
              name: "MATRICULADO",
              rows_preview: 200,
              columns_sample: ["COD_ALUMNO", "UNIDAD", "SEXO", "CURSO", "HORARIO", "CONDICION"],
              compatible: true,
            },
          ],
        },
      ],
    } as unknown as CalcMuestraWorkspace;
    const aulas = {
      frame: {
        aula_frame: [{ classroom_id: "CH-1" }],
        audit: [
          { metric: "input_rows", value: "41880" },
          { metric: "population_n", value: "16310" },
        ],
        warnings: [],
      },
    } as unknown as CalcMuestraAulasState;
    const html = render(ws, aulas);
    expect(html).toContain("matricula_2026_2.xlsx");
    expect(html).toContain('aria-label="Hoja leída de Base principal de matrícula"');
    expect(html).toContain("41,880 filas leídas");
    expect(html).toContain("6 columnas detectadas");
    expect(html).toContain(">Reemplazar archivo<");
    expect(html).toMatch(/(Compatible|Por revisar): \d+ de \d+ variables requeridas detectadas\./);
    expect(html).toContain("Columnas detectadas");
    expect(html).toContain("COD_ALUMNO");
    expect(html).toContain("1 Excel cargado");
    expect(html).toContain("Marco de 16,310");
    expect(html).not.toContain("—");
  });
});
