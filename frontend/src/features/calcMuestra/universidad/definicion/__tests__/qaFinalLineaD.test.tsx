/**
 * Checklist del QA visual final de aulas (2026-11-15), línea D:
 * - 2: cada tarjeta de Variables dice su base y, salvo razón, todas leen el
 *   perfil del archivo; una suma que pasa el total lo explica; una edad
 *   negativa se avisa.
 * - 8: un rol categórico confirmado sobre la columna de un identificador lo dice.
 * - 9: "Del archivo al marco" lleva flechas entre pasos; la insignia del
 *   estado de una base va en castellano normal.
 * - 10: Estudio apila el insumo y la identidad a ancho completo.
 * - 11: el ranking del Histórico no muestra columnas vacías sin causa.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import type {
  CalcMuestraAulasState,
  CalcMuestraComponente,
  CalcMuestraEstudio,
  CalcMuestraWorkspace,
  CalcMuestraWorkspaceVariableMapping,
} from "../../../../../api/client";
import type {
  CalcMuestraReferenciaAsistencia,
  CalcMuestraReferenciaAsistenciaCadenaSeleccion,
} from "../../../../../api/calcMuestra";
import type { ExploradorBasePerfil } from "../../../../../api/calcMuestraExploradorBase";
import type { UniversityObservedCategory } from "../../shared/categorias";
import { planInventarioValores } from "../../marco/inventarioUnicosModel";
import {
  cifrasDeTarjeta,
  columnaDeIdentificador,
  resumenesDesdePerfiles,
  unidadesDelMarco,
} from "../variablesPerfil";
import { VariableMapCard } from "../VariableMapCard";
import { DefBasesTab } from "../DefBasesTab";
import { DefEstudioTab } from "../DefEstudioTab";
import { RankingDesempenoCard } from "../RankingDesempenoCard";
import { columnasDelRanking, construirRankingDesempeno } from "../rankingDesempenoModel";

/* --- 2: Variables ---------------------------------------------------------- */

const workspace = {
  version: 2,
  source_mode: "dos_bases",
  source_bindings: [
    {
      id: "e", role: "estudiantes", label: "Matrícula", file_id: "f-1", sheet_name: "MATRICULADO",
      sheet_diagnostics: [{ name: "MATRICULADO", columns_sample: ["Código PUCP", "Formación", "Edad", "Sexo"] }],
    },
    {
      id: "c", role: "catalogo_curso_horario", label: "Catálogo", file_id: "f-1", sheet_name: "CURSO Y HORARIO",
      sheet_diagnostics: [{ name: "CURSO Y HORARIO", columns_sample: ["Curso-Horario", "Curso", "Tipo de docente"] }],
    },
  ],
  variable_mappings: [
    { role: "formation", label: "Formación", source_role: "base_madre", column: "Formación" },
    { role: "age", label: "Edad", source_role: "base_madre", column: "Edad" },
    { role: "sex", label: "Sexo", source_role: "base_madre", column: "Sexo" },
    { role: "teacher_type", label: "Tipo de docente", source_role: "catalogo_curso_horario", column: "Tipo de docente" },
  ],
} as unknown as CalcMuestraWorkspace;

// Formación: 29,086 pares estudiante-valor sobre 29,083 estudiantes.
const perfilMatricula: ExploradorBasePerfil = {
  sheet: "MATRICULADO", filas: 136284, filasBase: 136284, estudiantes: 29083, unidad: "estudiantes", unidadDisponible: true,
  columnas: [
    {
      columna: "Formación", tipo: "categorica", conDato: 29083, sinDato: 0, distintos: 5,
      categorias: [{ clave: "PREGRADO", n: 25158 }, { clave: "MAESTRIA", n: 2819 }],
      otras: { n: 1109, categorias: 3, truncadas: 0, filas: [] }, resumen: null,
    },
    {
      columna: "Sexo", tipo: "categorica", conDato: 29083, sinDato: 0, distintos: 2,
      categorias: [{ clave: "M", n: 14800 }, { clave: "F", n: 14283 }], otras: null, resumen: null,
    },
    {
      columna: "Edad", tipo: "numerica", conDato: 29083, sinDato: 0, distintos: 70, categorias: [], otras: null,
      resumen: { min: -1, max: 92, media: 22.8, p25: 19, p50: 21, p75: 24, bins: [{ desde: -1, hasta: 92, n: 29083 }] },
    },
  ],
};

const perfilCatalogo: ExploradorBasePerfil = {
  sheet: "CURSO Y HORARIO", filas: 12500, filasBase: 12500, estudiantes: null, unidad: "filas", unidadDisponible: false,
  columnas: [
    {
      columna: "Tipo de docente", tipo: "categorica", conDato: 12500, sinDato: 0, distintos: 2,
      categorias: [{ clave: "CONTRATADO", n: 12164 }, { clave: "ORDINARIO", n: 336 }], otras: null, resumen: null,
    },
  ],
};

function resumenes() {
  const plan = planInventarioValores(workspace);
  const perfiles = Object.fromEntries(plan.peticiones.map((p) => [p.clave, p.sheet === "MATRICULADO" ? perfilMatricula : perfilCatalogo]));
  return resumenesDesdePerfiles(plan, perfiles);
}

const categoriasSexoDelMarco: UniversityObservedCategory[] = [
  { role: "sex", variableLabel: "Sexo", column: "Sexo", observedColumn: "Sexo", raw: "M", label: "M", count: 10826, saved: false },
  { role: "sex", variableLabel: "Sexo", column: "Sexo", observedColumn: "Sexo", raw: "F", label: "F", count: 10536, saved: false },
];

describe("Variables: la base de cada tarjeta (QA final, 2)", () => {
  it("con el perfil del archivo leído, las categorías salen del archivo aunque el marco publique otras", () => {
    const cifras = cifrasDeTarjeta({
      role: "sex", valueType: "categorica", categories: categoriasSexoDelMarco,
      unidadMarco: "estudiantes", perfil: resumenes().get("sex") ?? null, numeric: null,
    });
    expect(cifras.chips.map((c) => [c.rotulo, c.n])).toEqual([["M", 14800], ["F", 14283]]);
    expect(cifras.base).toBe("Estudiantes del archivo");
    expect(cifras.multivalor).toBe(false);
  });

  it("Formación suma más que los estudiantes y lo dice", () => {
    const cifras = cifrasDeTarjeta({
      role: "formation", valueType: "categorica", categories: [],
      perfil: resumenes().get("formation") ?? null, numeric: null,
    });
    expect(cifras.base).toBe("Estudiantes del archivo");
    expect(cifras.multivalor).toBe(true);
  });

  it("una hoja sin columna de estudiante cuenta filas y nombra la hoja", () => {
    const cifras = cifrasDeTarjeta({
      role: "teacher_type", valueType: "categorica", categories: [],
      perfil: resumenes().get("teacher_type") ?? null, numeric: null,
    });
    expect(cifras.base).toBe("Filas de la hoja CURSO Y HORARIO");
    expect(cifras.multivalor).toBe(false);
  });

  it("sin perfil categórico, las categorías del marco dicen su unidad", () => {
    const poblacion = cifrasDeTarjeta({
      role: "level", valueType: "categorica",
      categories: [{ role: "level", variableLabel: "Ciclo", column: "Nivel", observedColumn: "Nivel", raw: "1.0", label: "1.0", count: 3662, saved: false }],
      unidadMarco: "estudiantes", perfil: null, numeric: null,
    });
    expect(poblacion.base).toBe("Estudiantes de la población objetivo");
    const filas = cifrasDeTarjeta({
      role: "condition", valueType: "categorica",
      categories: [{ role: "condition", variableLabel: "Condición", column: "Condición", observedColumn: "Condición", raw: "REGULAR", label: "REGULAR", count: 124167, saved: false }],
      unidadMarco: "filas leídas", perfil: null, numeric: null,
    });
    expect(filas.base).toBe("Filas de matrícula");
    const aulas = cifrasDeTarjeta({
      role: "modality", valueType: "categorica",
      categories: [{ role: "modality", variableLabel: "Modalidad", column: "Modalidad", observedColumn: "Modalidad", raw: "PRESENCIAL", label: "PRESENCIAL", count: 2561, saved: false }],
      unidadMarco: "aulas", perfil: null, numeric: null,
    });
    expect(aulas.base).toBe("Cursos-horario del marco");
  });

  it("la unidad del marco se lee de category_profiles por rol", () => {
    const estado = {
      frame: {
        category_profiles: [
          { role: "sex", raw: "M", count: 1, unit_label: "estudiantes" },
          { role: "condition", raw: "REGULAR", count: 1, unit_label: "filas leídas" },
        ],
      },
    } as unknown as CalcMuestraAulasState;
    const unidades = unidadesDelMarco(estado);
    expect(unidades.get("sex")).toBe("estudiantes");
    expect(unidades.get("condition")).toBe("filas leídas");
  });

  it("una edad negativa se avisa con el mínimo leído", () => {
    const cifras = cifrasDeTarjeta({
      role: "age", valueType: "numerica", categories: [],
      perfil: resumenes().get("age") ?? null, numeric: null,
    });
    expect(cifras.base).toBe("Estudiantes del archivo");
    expect(cifras.fueraDeRango).toBe("Hay edades negativas (mínimo -1).");
    const sana = cifrasDeTarjeta({
      role: "age", valueType: "numerica", categories: [], perfil: null,
      numeric: { count: 10, min: 16, max: 40, mean: 21 },
    });
    expect(sana.fueraDeRango).toBeNull();
  });

  it("la tarjeta pinta la base, la nota de varios valores y el aviso de rango", () => {
    const formacion = { role: "formation", label: "Formación", required: false, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={formacion} valueType="categorica" columns={["Formación"]} suggested="Formación"
        confirmedColumn="Formación" selectValue="Formación" categories={[]} numeric={null}
        perfil={resumenes().get("formation") ?? null}
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).toContain("Estudiantes del archivo");
    expect(html).toContain("Un estudiante puede tener más de un valor.");
    const edad = { role: "age", label: "Edad", required: false, source_role: "base_madre", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const htmlEdad = renderToStaticMarkup(
      <VariableMapCard
        base={edad} valueType="numerica" columns={["Edad"]} suggested="Edad"
        confirmedColumn="Edad" selectValue="Edad" categories={[]} numeric={null}
        perfil={resumenes().get("age") ?? null}
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(htmlEdad).toContain("Hay edades negativas (mínimo -1).");
  });
});

/* --- 8: Nivel del curso sobre la columna de códigos ------------------------- */

describe("Variables: un rol categórico sobre la columna de un identificador (QA final, 8)", () => {
  const mapeos = [
    { role: "course_id", label: "Curso o código de curso", source_role: "base_madre", column: "Curso" },
    { role: "course_level", label: "Nivel del curso", source_role: "catalogo_curso_horario", column: "Curso" },
    { role: "sex", label: "Sexo", source_role: "base_madre", column: "Sexo" },
  ] as CalcMuestraWorkspaceVariableMapping[];

  it("Nivel del curso con la columna de Curso se detecta; Sexo no", () => {
    expect(columnaDeIdentificador(mapeos, "course_level")).toBe("Curso o código de curso");
    expect(columnaDeIdentificador(mapeos, "sex")).toBeNull();
    // Los identificadores no se acusan entre sí.
    expect(columnaDeIdentificador(mapeos, "course_id")).toBeNull();
  });

  it("la tarjeta lo dice y ofrece la sugerida", () => {
    const base = { role: "course_level", label: "Nivel del curso", required: false, source_role: "catalogo_curso_horario", column: "" } as CalcMuestraWorkspaceVariableMapping;
    const html = renderToStaticMarkup(
      <VariableMapCard
        base={base} valueType="categorica" columns={["Curso", "Nivel del curso"]} suggested="Nivel del curso"
        confirmedColumn="Curso" selectValue="Curso" categories={[]} numeric={null}
        columnaDeIdentificador="Curso o código de curso"
        hasFrame flash={false} onSelect={() => undefined} onConfirm={() => undefined} onClear={() => undefined}
      />,
    );
    expect(html).toContain("Es la misma columna que Curso o código de curso; la sugerida es Nivel del curso.");
  });
});

/* --- 9: Fuentes ------------------------------------------------------------ */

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

describe("Fuentes (QA final, 9)", () => {
  const ws = {
    ...vacio,
    source_mode: "base_madre",
    source_bindings: [
      {
        id: "src-base-madre", role: "base_madre", label: "Base principal de matrícula",
        file_id: "f-1", file_name: "matricula.xlsx", sheet_name: "MATRICULADO",
        sheet_diagnostics: [{ name: "MATRICULADO", rows_preview: 80, columns_sample: ["COD_ALUMNO", "UNIDAD", "SEXO", "CURSO", "HORARIO", "CONDICION"], compatible: true }],
      },
    ],
  } as unknown as CalcMuestraWorkspace;
  const html = renderToStaticMarkup(
    <DefBasesTab
      workspace={ws}
      aulasState={null}
      referencia={null}
      onWorkspace={() => undefined}
      onSourceUpload={() => undefined}
      onSourceBuild={() => undefined}
      onReferenceSheetChange={() => undefined}
      uploadingSourceId={null}
    />,
  );

  it("Del archivo al marco: una flecha entre cada par de pasos", () => {
    const pasos = html.slice(html.indexOf('class="cmv2-fuentes-pasos"'), html.indexOf("</ol>", html.indexOf('class="cmv2-fuentes-pasos"')));
    expect(pasos.match(/class="cmv2-fuentes-flecha"/g)?.length).toBe(2);
  });

  it("la insignia de estado va con mayúscula inicial", () => {
    const estados = [...html.matchAll(/class="cmv2-defi-status[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1]!);
    expect(estados.length).toBeGreaterThan(0);
    for (const estado of estados) expect(estado.charAt(0)).toBe(estado.charAt(0).toLocaleUpperCase("es"));
  });
});

/* --- 10: Estudio ----------------------------------------------------------- */

describe("Estudio (QA final, 10)", () => {
  it("insumo e identidad apilados; la identidad reparte sus campos en dos columnas", () => {
    const estudio = {
      titulo: "Muestra", contexto: { cliente: "", descripcion_libre: "" }, componentes: [],
    } as unknown as CalcMuestraEstudio;
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DefEstudioTab
          estudio={estudio}
          workspace={{ ...vacio, source_mode: "base_madre" } as CalcMuestraWorkspace}
          totalComp={{ marco: { marco_validado: 0 }, resultado: null } as unknown as CalcMuestraComponente}
          aulasState={null}
          onTitulo={() => undefined}
          onContexto={() => undefined}
          onWorkspace={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(html).not.toContain("cmv2-estudio-fila");
    expect(html).toContain('class="cmv2-estudio-identidad"');
    expect(html.match(/class="cmv2-estudio-identidad-col"/g)?.length).toBe(2);
    expect(html.indexOf("Identidad del estudio")).toBeGreaterThan(html.indexOf("Con qué insumo empiezas"));
  });
});

/* --- 11: Histórico --------------------------------------------------------- */

function escalon(over: Record<string, unknown>) {
  return {
    posicion: 1, semana: 2, rol: "Titular", curso_horario: "A2025-00-004", estado: "aplicado",
    efectivas: 20, efectivas_mujeres: 9, efectivas_hombres: 11, elegibles: 32, rendimiento: 0.63,
    motivo: null, motivo_codigo: null, ...over,
  };
}

function cadena(over: Record<string, unknown>): CalcMuestraReferenciaAsistenciaCadenaSeleccion {
  return {
    cadena: 1, facultad: "Derecho", titular: "A2025-00-004", nombre_curso: "", horario: "0901",
    efectivas_mujeres: 9, efectivas_hombres: 11,
    escalones: [escalon({}), escalon({ posicion: 2, rol: "Reemplazo", curso_horario: "A2025-00-009", rendimiento: 0.5 })],
    escalones_trabajados: 2, aplicados: 2, resuelta_en: 2, semana_inicio: 2, semana_fin: 2,
    efectivas: 36, elegibles: 64, rendimiento: 0.56, ...over,
  } as CalcMuestraReferenciaAsistenciaCadenaSeleccion;
}

const referencia = { cadenas_reemplazo: { filas: [cadena({})] } } as unknown as CalcMuestraReferenciaAsistencia;

describe("Histórico: columnas del marco vigente (QA final, 11)", () => {
  it("ninguna aula aplicada en el marco vigente: se ocultan tipo, ciclo y elegibles de hoy, con la causa", () => {
    const marco = [{ classroom_id: "der268_0901", condicion_curso: "OBLIGATORIO", course_level_num: 5, sex_top_1: "F", sex_top_1_n: 10 }];
    const ranking = construirRankingDesempeno(referencia.cadenas_reemplazo!.filas, marco)!;
    const columnas = columnasDelRanking(ranking, marco.length > 0);
    expect(columnas).toMatchObject({ tipo: false, ciclo: false, elegiblesHoy: false });
    expect(columnas.nota).toBe("Ninguna de las 2 aulas aplicadas está en el marco vigente, así que no hay tipo, ciclo ni elegibles de hoy.");
    const html = renderToStaticMarkup(<RankingDesempenoCard referencia={referencia} aulaFrame={marco} />);
    expect(html).not.toContain(">Tipo<");
    expect(html).not.toContain(">Ciclo<");
    expect(html).not.toContain(">Eleg. hoy M/H<");
    expect(html).toContain(columnas.nota!);
  });

  it("sin marco construido la causa es otra", () => {
    const ranking = construirRankingDesempeno(referencia.cadenas_reemplazo!.filas, [])!;
    expect(columnasDelRanking(ranking, false).nota).toBe("Tipo, ciclo y elegibles de hoy salen del marco vigente, que todavía no está construido.");
  });

  it("con el cruce por código, las columnas se muestran y la cobertura parcial se declara", () => {
    const marco = [{ classroom_id: "a2025_00_004", condicion_curso: "OBLIGATORIO", course_level_num: 5, sex_top_1: "F", sex_top_1_n: 10, sex_top_2: "M", sex_top_2_n: 12 }];
    const ranking = construirRankingDesempeno(referencia.cadenas_reemplazo!.filas, marco)!;
    const columnas = columnasDelRanking(ranking, true);
    expect(columnas).toMatchObject({ tipo: true, ciclo: true, elegiblesHoy: true });
    expect(columnas.nota).toBe("1 de las 2 aulas aplicadas está en el marco vigente; tipo, ciclo y elegibles de hoy salen de ahí.");
    const html = renderToStaticMarkup(<RankingDesempenoCard referencia={referencia} aulaFrame={marco} />);
    expect(html).toContain(">Tipo<");
    expect(html).toContain("obligatorio");
  });
});
