/**
 * Oleada 3b, 5.6: Estudio con el insumo inicial permanente, la identidad en
 * tabla con la Etapa segmentada, el mapa de cinco cajas y la tabla "Recorrido
 * del estudio". Sin MuestraFlowDiagram ni embudo de barras (D18); ejemplo
 * trabajado y respaldo al pie (D22).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import type {
  CalcMuestraAulasState,
  CalcMuestraComponente,
  CalcMuestraEstudio,
  CalcMuestraWorkspace,
} from "../../../../../api/client";
import { DefEstudioTab } from "../DefEstudioTab";

const workspace = {
  version: 2,
  frame_mode: "sin_definir",
  marco_disponible: "",
  fuente_marco: "",
  unidad_observacion: "",
  unidad_muestreo: "",
  variables_control: [],
  escenarios: [],
  notas_diseno: "",
  source_mode: "base_madre",
} as unknown as CalcMuestraWorkspace;

const estudio = {
  titulo: "Encuesta de opinión estudiantil 2026",
  contexto: { cliente: "Dirección académica", descripcion_libre: "" },
  componentes: [],
} as unknown as CalcMuestraEstudio;

const totalComp = { marco: { marco_validado: 0 }, resultado: null } as unknown as CalcMuestraComponente;

function render(ws: CalcMuestraWorkspace, aulasState: CalcMuestraAulasState | null = null) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DefEstudioTab
        estudio={estudio}
        workspace={ws}
        totalComp={totalComp}
        aulasState={aulasState}
        onTitulo={() => undefined}
        onContexto={() => undefined}
        onWorkspace={() => undefined}
      />
    </MemoryRouter>,
  );
}

describe("Estudio (5.6)", () => {
  it("sin datos: el insumo es un panel permanente y las cajas dicen Pendiente", () => {
    const html = render(workspace);
    expect(html).toContain("Con qué insumo empiezas");
    expect(html).toContain("Base madre de matrícula");
    expect(html).toContain("Elegido");
    // Sin archivo, elegir otro insumo está habilitado.
    expect(html).not.toContain('title="Se cambia en Fuentes"');
    expect(html).toContain("Identidad del estudio");
    expect(html).toContain("Encuesta de opinión estudiantil 2026");
    expect(html).toContain("Editar en la Ficha del estudio");
    expect(html).toContain('role="radio"');
    expect(html).toContain(">Propuesta<");
    expect(html).toContain(">Campo<");
    // La etapa ya no es un select con raya en sus opciones.
    expect(html).not.toContain("Propuesta —");
    expect(html).not.toContain("<select");
    expect(html).toContain("Mapa del recorrido");
    for (const caja of ["Base", "Marco", "Cálculo", "Selección", "Entrega"]) expect(html).toContain(`<small>${caja}</small>`);
    expect(html.match(/data-pendiente="true"/g)?.length).toBe(5);
    expect(html).toContain('data-fin="true"');
    expect(html).toContain("Recorrido del estudio");
    expect(html).toContain("Quién es elegible y qué cursos-horario entran");
    // D18: ni el diagrama de seis pasos ni el embudo de barras.
    expect(html).not.toContain("cmv2-muestra-flow");
    expect(html).not.toContain("cmv2-uni-flujo");
    // D22: ejemplo y respaldo al pie, después de la tabla.
    expect(html.indexOf("Ejemplo trabajado")).toBeGreaterThan(html.indexOf("Recorrido del estudio"));
  });

  it("con archivo y marco: Elegir se deshabilita y las cajas traen cifras del motor", () => {
    const ws = {
      ...workspace,
      source_bindings: [{ id: "b", role: "base_madre", label: "Base", file_id: "f-1", file_name: "matricula.xlsx" }],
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
    expect(html).toContain('title="Se cambia en Fuentes"');
    expect(html).toMatch(/<button[^>]*disabled[^>]*title="Se cambia en Fuentes"|<button[^>]*title="Se cambia en Fuentes"[^>]*disabled/);
    expect(html).toContain("41,880");
    expect(html).toContain("16,310");
    expect(html).toContain("Cifras del motor");
    expect(html.match(/data-pendiente="true"/g)?.length).toBe(3);
  });
});
