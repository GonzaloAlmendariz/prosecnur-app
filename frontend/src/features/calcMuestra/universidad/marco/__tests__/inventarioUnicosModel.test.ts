import { describe, expect, it } from "vitest";
import type { CalcMuestraAulasState } from "../../../../../api/client";
import type { CalcMuestraWorkspace } from "../../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../../api/calcMuestraExploradorBase";
import {
  computeInventarioUnicos,
  embudoCoincidencia,
  filasInventarioValores,
  hallazgosDeRelacion,
  planInventarioValores,
} from "../inventarioUnicosModel";

type Frame = NonNullable<CalcMuestraAulasState["frame"]>;

function frameWith(overrides: Partial<Frame>): Frame {
  return {
    schema: "calc_muestra_aulas_frame_v1",
    generated_at: "2026-07-14T00:00:00Z",
    input_mode: "base_madre",
    config: {},
    frame_hash: "hash",
    aula_frame: [],
    audit: [],
    warnings: [],
    ...overrides,
  } as Frame;
}

describe("computeInventarioUnicos", () => {
  it("marca sin datos cuando no hay frame", () => {
    const out = computeInventarioUnicos(null);
    expect(out.hasData).toBe(false);
    expect(out.filasLeidas).toBe(0);
    expect(out.alumnos.unicos).toBe(0);
    expect(out.cursosHorario.unicos).toBe(0);
  });

  it("prioriza los agregados del perfil y calcula colapso y razón por alumno y CH", () => {
    const frame = frameWith({
      audit: [{ metric: "input_rows", value: "136284" }] as unknown as Frame["audit"],
      perfil: {
        schema: "calc_muestra_aulas_perfil_v1",
        universo: 29090,
        poblacion_n: 28000,
        aulas_totales: 5263,
        marco_aulas: 5000,
        sexo_labels: [],
        embudo_alumno: [],
        embudo_aula: [],
        facultades: [],
        cobertura: { elegibles: 0, alcanzables: 0, pct: null },
      },
    });
    const out = computeInventarioUnicos(frame);
    expect(out.hasData).toBe(true);
    expect(out.filasLeidas).toBe(136284);
    // Alumnos: 136284 → 29090
    expect(out.alumnos.unicos).toBe(29090);
    expect(out.alumnos.colapso).toBe(136284 - 29090);
    expect(out.alumnos.filasPorUnidad).toBeCloseTo(136284 / 29090, 4);
    // Cursos-horario: 136284 → 5263
    expect(out.cursosHorario.unicos).toBe(5263);
    expect(out.cursosHorario.colapso).toBe(136284 - 5263);
    expect(out.cursosHorario.filasPorUnidad).toBeCloseTo(136284 / 5263, 4);
    // La fracción única del CH es pequeña pero > 0.
    expect(out.cursosHorario.fraccionUnica).toBeGreaterThan(0);
    expect(out.cursosHorario.fraccionUnica).toBeLessThan(0.1);
  });

  it("cae a la longitud de population_pool y aula_frame cuando falta perfil", () => {
    const frame = frameWith({
      audit: [{ metric: "input_rows", value: "10" }] as unknown as Frame["audit"],
      population_pool: [{ student_id: "a" }, { student_id: "b" }, { student_id: "c" }] as unknown as Frame["population_pool"],
      aula_frame: [
        { classroom_id: "A", eligible_n: 4 },
        { classroom_id: "B", eligible_n: 6 },
      ] as unknown as Frame["aula_frame"],
    });
    const out = computeInventarioUnicos(frame);
    expect(out.alumnos.unicos).toBe(3);
    expect(out.cursosHorario.unicos).toBe(2);
    // Matrículas elegibles = suma de eligible_n del aula_frame.
    expect(out.matriculasElegibles).toBe(10);
    // 10 matrículas / 3 alumnos.
    expect(out.matriculasPorAlumno).toBeCloseTo(10 / 3, 4);
  });

  it("nunca produce colapso negativo si los únicos superan las filas leídas", () => {
    const frame = frameWith({
      audit: [{ metric: "input_rows", value: "2" }] as unknown as Frame["audit"],
      population_pool: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }] as unknown as Frame["population_pool"],
    });
    const out = computeInventarioUnicos(frame);
    expect(out.alumnos.colapso).toBe(0);
    expect(out.alumnos.fraccionUnica).toBe(1);
  });
});

// Oleada 3b, 5.8: embudo de coincidencia, hallazgos y plan del inventario por columna.

describe("embudoCoincidencia", () => {
  it("ordena de mayor a menor y mide cada barra contra la mayor", () => {
    const filas = embudoCoincidencia({ matched: 1455, baseOnly: 57, catalogOnly: 31 });
    expect(filas.map((f) => f.id)).toEqual(["emparejados", "base", "catalogo"]);
    expect(filas[0]!.fraccion).toBe(1);
    expect(filas[1]!.fraccion).toBeCloseTo(57 / 1455, 6);
    expect(filas.map((f) => f.rotulo)).toEqual(["Emparejados", "Solo en la base principal", "Solo en el catálogo"]);
  });

  it("sin cifras no inventa barras", () => {
    const filas = embudoCoincidencia({ matched: 0, baseOnly: 0, catalogOnly: 0 });
    expect(filas.every((f) => f.fraccion === 0)).toBe(true);
  });
});

describe("hallazgosDeRelacion", () => {
  it("cada hallazgo del motor lleva los ejemplos de su vista previa", () => {
    const out = hallazgosDeRelacion({
      issues: [
        { code: "aulas_base_sin_catalogo", severity: "media", title: "Sin ficha", detail: "8 cursos-horario" },
        { code: "catalogo_llaves_duplicadas", severity: "alta", title: "Duplicados", detail: "" },
      ],
      unmatched_base_preview: ["EST210-0402"],
      duplicate_catalog_preview: ["MAT101-0101", "MAT101-0102"],
      catalog_only_preview: [],
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ codigo: "aulas_base_sin_catalogo", ejemplos: ["EST210-0402"] });
    expect(out[1]).toMatchObject({ codigo: "catalogo_llaves_duplicadas", severidad: "alta", ejemplos: ["MAT101-0101", "MAT101-0102"] });
  });

  it("una vista previa sin hallazgo que la reclame no se pierde", () => {
    const out = hallazgosDeRelacion({ issues: [], catalog_only_preview: ["FIS100-0201"] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      codigo: "catalogo_fuera_de_base",
      titulo: "Cursos-horario del catálogo sin matrícula en la base",
      ejemplos: ["FIS100-0201"],
    });
  });

  it("sin issues ni vistas previas devuelve vacío", () => {
    expect(hallazgosDeRelacion({})).toEqual([]);
  });
});

const workspaceDosBases = {
  version: 2,
  source_mode: "dos_bases",
  source_bindings: [
    {
      id: "e", role: "estudiantes", label: "Estudiantes", file_id: "f-est", sheet_name: "MATRICULADO",
      sheet_diagnostics: [{ name: "MATRICULADO", columns_sample: ["COD_ALUMNO", "UNIDAD", "SEXO"] }],
    },
    {
      id: "c", role: "catalogo_curso_horario", label: "Catálogo", file_id: "f-cat", sheet_name: "CURSO Y HORARIO",
      sheet_diagnostics: [{ name: "CURSO Y HORARIO", columns_sample: ["CURSO", "HORARIO"] }],
    },
  ],
  variable_mappings: [
    { role: "faculty", label: "Facultad", source_role: "base_madre", column: "UNIDAD" },
    { role: "sex", label: "Sexo", source_role: "base_madre", column: "SEXO" },
    { role: "course_id", label: "Curso", source_role: "catalogo_curso_horario", column: "CURSO" },
    { role: "docente", label: "Docente", source_role: "catalogo_curso_horario", column: "DOCENTE" },
    { role: "program", label: "Carrera", source_role: "base_madre", column: "" },
  ],
} as unknown as CalcMuestraWorkspace;

describe("planInventarioValores", () => {
  it("pide solo las columnas mapeadas, a la hoja que las trae, una petición por archivo", () => {
    const plan = planInventarioValores(workspaceDosBases);
    expect(plan.peticiones.map((p) => [p.fileId, p.sheet, p.columnas.map((c) => c.columna)])).toEqual([
      ["f-est", "MATRICULADO", ["UNIDAD", "SEXO"]],
      ["f-cat", "CURSO Y HORARIO", ["CURSO"]],
    ]);
    // DOCENTE no está en ninguna hoja declarada: no se descarta, se avisa.
    expect(plan.sinArchivo.map((c) => c.columna)).toEqual(["DOCENTE"]);
  });

  it("sin mapeos no hay nada que pedir", () => {
    const plan = planInventarioValores({ ...workspaceDosBases, variable_mappings: [] });
    expect(plan.peticiones).toEqual([]);
    expect(plan.sinArchivo).toEqual([]);
  });
});

describe("filasInventarioValores", () => {
  it("cruza por nombre de columna y toma la categoría más frecuente del motor", () => {
    const plan = planInventarioValores(workspaceDosBases);
    const perfilEst = {
      sheet: "MATRICULADO", filas: 10, filasBase: 10, estudiantes: null, unidad: "filas", unidadDisponible: false,
      columnas: [
        { columna: "UNIDAD", tipo: "categorica", conDato: 10, sinDato: 0, distintos: 3, categorias: [{ clave: "Ciencias", n: 6 }], otras: null, resumen: null },
      ],
    } as ExploradorBasePerfil;
    const filas = filasInventarioValores(plan, { [plan.peticiones[0]!.clave]: perfilEst });
    const porColumna = Object.fromEntries(filas.map((f) => [f.columna, f]));
    expect(porColumna.UNIDAD).toMatchObject({ estado: "leida", unicos: 3, vacios: 0, masFrecuente: "Ciencias" });
    // SEXO se pidió y el perfil no la trae: fuera de la hoja, no cero.
    expect(porColumna.SEXO).toMatchObject({ estado: "fuera-de-hoja", unicos: null, vacios: null });
    // El catálogo todavía no respondió.
    expect(porColumna.CURSO).toMatchObject({ estado: "pendiente" });
    expect(porColumna.DOCENTE).toMatchObject({ estado: "sin-archivo" });
  });
});
