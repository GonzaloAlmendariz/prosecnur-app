/**
 * Checklist QA aulas o3b, ítem 5 (Variables):
 * - las tarjetas leen el mismo perfil del archivo que el Explorador y el
 *   Inventario, cruzando por el nombre exacto de la columna;
 * - Matriculados se resume aunque el marco publique la columna con el nombre
 *   del motor (`enrolled_total`);
 * - una columna que vive en la otra hoja no se acusa como ausente, y una
 *   ausente de verdad no se pinta como Confirmada.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraWorkspace, CalcMuestraWorkspaceVariableMapping } from "../../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../../api/calcMuestraExploradorBase";
import { planInventarioValores } from "../../marco/inventarioUnicosModel";
import { resumenesDesdePerfiles, variablesHuerfanas } from "../variablesPerfil";
import { universityNumericColumnSummary } from "../variableRoles";
import { VariableMapCard } from "../VariableMapCard";

const workspace = {
  version: 2,
  source_mode: "dos_bases",
  source_bindings: [
    {
      id: "e", role: "estudiantes", label: "Matrícula", file_id: "f-1", sheet_name: "HOJA_A",
      sheet_diagnostics: [{ name: "HOJA_A", columns_sample: ["Código", "Facultad", "Formación", "Edad"] }],
    },
    {
      id: "c", role: "catalogo_curso_horario", label: "Catálogo", file_id: "f-1", sheet_name: "HOJA_B",
      sheet_diagnostics: [{ name: "HOJA_B", columns_sample: ["Curso-Horario", "Curso", "Matriculados"] }],
    },
  ],
  variable_mappings: [
    { role: "formation", label: "Formación", source_role: "base_madre", column: "Formación" },
    { role: "age", label: "Edad", source_role: "base_madre", column: "Edad" },
    { role: "enrolled_total", label: "Matriculados del curso-horario", source_role: "catalogo_curso_horario", column: "Matriculados" },
    { role: "course_schedule_id", label: "Código único de curso y horario", source_role: "base_madre", column: "Curso-Horario" },
    { role: "faculty", label: "Facultad", source_role: "base_madre", column: "UNIDAD_VIEJA" },
  ],
} as unknown as CalcMuestraWorkspace;

const perfilA: ExploradorBasePerfil = {
  sheet: "HOJA_A", filas: 100, filasBase: 100, estudiantes: 40, unidad: "estudiantes", unidadDisponible: true,
  columnas: [
    { columna: "Formación", tipo: "categorica", conDato: 40, sinDato: 0, distintos: 3, categorias: [{ clave: "Pregrado", n: 35 }, { clave: "Maestría", n: 4 }, { clave: "Doctorado", n: 1 }], otras: null, resumen: null },
    { columna: "Edad", tipo: "numerica", conDato: 40, sinDato: 0, distintos: 12, categorias: [], otras: null, resumen: { min: 16, max: 45, media: 21.4, p25: 18, p50: 20, p75: 23, bins: [{ desde: 16, hasta: 45, n: 40 }] } },
  ],
};

const perfilB: ExploradorBasePerfil = {
  sheet: "HOJA_B", filas: 6, filasBase: 6, estudiantes: null, unidad: "filas", unidadDisponible: false,
  columnas: [
    { columna: "Matriculados", tipo: "numerica", conDato: 6, sinDato: 0, distintos: 6, categorias: [], otras: null, resumen: { min: 4, max: 60, media: 31, p25: 10, p50: 30, p75: 50, bins: [{ desde: 4, hasta: 60, n: 6 }] } },
  ],
};

describe("Variables leen el perfil del archivo (o3b, 5)", () => {
  it("categóricas y numéricas por el nombre exacto de la columna de su hoja", () => {
    const plan = planInventarioValores(workspace);
    const perfiles = Object.fromEntries(plan.peticiones.map((p) => [p.clave, p.sheet === "HOJA_A" ? perfilA : perfilB]));
    const resumenes = resumenesDesdePerfiles(plan, perfiles);
    expect(resumenes.get("formation")?.categorias.map((c) => c.clave)).toEqual(["Pregrado", "Maestría", "Doctorado"]);
    expect(resumenes.get("age")?.numerica).toEqual({ count: 40, min: 16, max: 45, mean: 21.4 });
    expect(resumenes.get("enrolled_total")?.numerica).toEqual({ count: 6, min: 4, max: 60, mean: 31 });
    expect(resumenes.get("age")?.estado).toBe("leida");
    // Ronda 2: lo que no llega deja rastro propio, sin inventar cifras.
    // UNIDAD_VIEJA no está en ninguna hoja declarada.
    expect(resumenes.get("faculty")).toMatchObject({ estado: "sin-archivo", categorias: [], numerica: null });
  });

  it("una columna pedida que el perfil no trae, o una hoja sin respuesta, quedan con su estado", () => {
    const plan = planInventarioValores(workspace);
    const claveA = plan.peticiones.find((p) => p.sheet === "HOJA_A")!.clave;
    const sinEdad = { ...perfilA, columnas: perfilA.columnas.filter((c) => c.columna !== "Edad") };
    const resumenes = resumenesDesdePerfiles(plan, { [claveA]: sinEdad });
    expect(resumenes.get("age")).toMatchObject({ estado: "sin-columna", numerica: null });
    // La hoja del catálogo no respondió.
    expect(resumenes.get("enrolled_total")).toMatchObject({ estado: "sin-hoja", numerica: null });
  });

  it("con error de lectura la tarjeta dice la causa y no que no hay categorías", () => {
    const base = { role: "formation", label: "Formación", required: false, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={base} valueType="categorica" columns={["Formación"]} suggested="Formación"
        confirmedColumn="Formación" selectValue="Formación" categories={[]} numeric={null}
        errorLectura="El archivo declarado ya no esta disponible en la sesion."
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).toContain("No se pudo leer la columna: El archivo declarado ya no esta disponible en la sesion.");
    expect(html).not.toContain("Sin categorías detectadas");
  });

  it("una columna que no vino en la lectura lo dice", () => {
    const base = { role: "age", label: "Edad", required: false, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={base} valueType="numerica" columns={["Edad"]} suggested="Edad"
        confirmedColumn="Edad" selectValue="Edad" categories={[]} numeric={null}
        perfil={{ estado: "sin-columna", categorias: [], restantes: 0, numerica: null }}
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).toContain("La columna no vino en la lectura de la base.");
    expect(html).not.toContain("Sin valores numéricos legibles");
  });

  it("Matriculados se resume con la columna del motor cuando el marco ya la renombró", () => {
    const filas = [{ classroom_id: "A", enrolled_total: 30 }, { classroom_id: "B", enrolled_total: 10 }];
    expect(universityNumericColumnSummary(filas, "Matriculados")).toBeNull();
    expect(universityNumericColumnSummary(filas, "Matriculados", "enrolled_total")).toEqual({ count: 2, min: 10, max: 30, mean: 20 });
  });

  it("solo se acusa la columna que ninguna de sus hojas trae", () => {
    const huerfanas = variablesHuerfanas(workspace, null);
    expect(huerfanas.map((h) => h.role)).toEqual(["faculty"]);
  });

  it("la tarjeta de una columna ausente no dice Confirmada", () => {
    const base = { role: "faculty", label: "Facultad", required: true, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={base} valueType="categorica" columns={["Facultad"]} suggested="Facultad"
        confirmedColumn="UNIDAD_VIEJA" selectValue="UNIDAD_VIEJA" categories={[]} numeric={null}
        hasFrame flash={false} huerfana onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).not.toContain("Confirmada");
    expect(html).toContain("No está en el archivo");
    expect(html).toContain('data-state="falta"');
  });

  it("la tarjeta muestra las categorías del perfil cuando el marco no las trae", () => {
    const base = { role: "formation", label: "Formación", required: false, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={base} valueType="categorica" columns={["Formación"]} suggested="Formación"
        confirmedColumn="Formación" selectValue="Formación" categories={[]} numeric={null}
        perfil={{ estado: "leida", categorias: [{ clave: "Pregrado", n: 35 }, { clave: "Maestría", n: 4 }], restantes: 0, numerica: null }}
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).toContain("Pregrado");
    expect(html).toContain("35");
    expect(html).not.toContain("Sin categorías detectadas");
  });
});
