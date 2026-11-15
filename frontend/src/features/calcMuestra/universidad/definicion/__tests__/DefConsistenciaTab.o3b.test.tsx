/**
 * Oleada 3b, 5.8: Consistencia con medidor y embudo de coincidencia, panel de
 * llaves con tres cifras y hallazgos, e inventario por columna mapeada. Sin
 * "filas con llave repetida" ni "Ver filas" (D21).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { DefConsistenciaTab } from "../DefConsistenciaTab";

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
  source_mode: "dos_bases",
} as unknown as CalcMuestraWorkspace;

const conRelacion = {
  frame: {
    aula_frame: [{ classroom_id: "CH-1" }],
    audit: [{ metric: "input_rows", value: "41880" }],
    perfil: { universo: 22140, aulas_totales: 2960 },
    relation_audit: {
      used: true,
      status: "revisar",
      match_rate_classrooms: 0.962,
      matched_classrooms: 1455,
      base_classrooms: 1512,
      unmatched_base_classrooms: 57,
      catalog_only_classrooms: 31,
      unmatched_base_preview: ["EST210-0402"],
      catalog_only_preview: [],
      duplicate_catalog_preview: [],
      issues: [
        { code: "aulas_base_sin_catalogo", severity: "media", title: "Cursos-horario sin ficha", detail: "57 cursos-horario" },
      ],
    },
    warnings: [],
  },
} as unknown as CalcMuestraAulasState;

function render(aulasState: CalcMuestraAulasState | null, ws: CalcMuestraWorkspace = workspace) {
  return renderToStaticMarkup(<DefConsistenciaTab workspace={ws} aulasState={aulasState} />);
}

describe("Consistencia (5.8)", () => {
  it("con relación: medidor, embudo de tres filas ordenado y las tres cifras de llaves", () => {
    const html = render(conRelacion);
    expect(html).toContain("Coincidencia por curso y horario");
    expect(html).toContain("cmv2-medidor-valor");
    expect(html).toContain("1,455 de 1,512 cursos-horario emparejados");
    const emp = html.indexOf(">Emparejados</small>");
    const base = html.indexOf(">Solo en la base principal</small>");
    const cat = html.indexOf(">Solo en el catálogo</small>");
    expect(emp).toBeGreaterThan(-1);
    expect(base).toBeGreaterThan(emp);
    expect(cat).toBeGreaterThan(base);
    expect(html).toContain("Llaves estudiante y curso-horario");
    for (const rotulo of ["Filas leídas", "Estudiantes únicos", "Cursos-horario únicos"]) expect(html).toContain(rotulo);
    expect(html).toContain("41,880");
    expect(html).toContain("22,140");
    expect(html).toContain("2,960");
    // Hallazgo con su ejemplo de la vista previa del motor.
    expect(html).toContain("Cursos-horario sin ficha");
    expect(html).toContain("EST210-0402");
    // D21 y retiro de la tarjeta doble.
    expect(html).not.toContain("llave repetida");
    expect(html).not.toContain("Ver filas");
    expect(html).not.toContain("Inventario de únicos");
    expect(html).toContain("Inventario de valores únicos");
  });

  it("sin marco: el veredicto del motor dentro del panel, sin llaves ni medidor", () => {
    const html = render(null);
    expect(html).toContain("Construye el marco para validar la consistencia.");
    expect(html).not.toContain("cmv2-medidor");
    expect(html).not.toContain("Llaves estudiante y curso-horario");
    // Sin columnas mapeadas el inventario contiene su vacío y lo clasifica.
    expect(html).toContain("Sin columnas mapeadas");
    expect(html).toContain('data-audit-ready="vacio:sin-columnas-mapeadas"');
  });

  it("con columnas mapeadas el inventario muestra su carga como bloque transitorio", () => {
    const ws = {
      ...workspace,
      source_bindings: [
        {
          id: "e", role: "estudiantes", label: "Estudiantes", file_id: "f-est", sheet_name: "MATRICULADO",
          sheet_diagnostics: [{ name: "MATRICULADO", columns_sample: ["UNIDAD"] }],
        },
      ],
      variable_mappings: [{ role: "faculty", label: "Facultad", source_role: "base_madre", column: "UNIDAD" }],
    } as unknown as CalcMuestraWorkspace;
    const html = render(conRelacion, ws);
    // Antes de la primera respuesta, la carga es un bloque con su marca transitoria.
    expect(html).toContain("Leyendo las columnas mapeadas");
    expect(html).toMatch(/<div data-audit-ready="false">/);
  });
});
