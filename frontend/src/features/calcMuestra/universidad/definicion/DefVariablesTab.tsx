/**
 * Pestaña "Variables" de Definición: mapeo MANUAL de las columnas de la base a
 * los roles que necesita el motor (§3.3.1). La detección automática solo
 * SUGIERE; nada queda "listo" hasta que el usuario confirma cada campo. El
 * estado durable vive en workspace.variable_mappings (confirmar = escribir la
 * columna, quitar = borrar la entrada). Las tarjetas diferencian variables
 * categóricas (categorías reales del marco) de numéricas (rango) — §3.3.2.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Database, ListChecks } from "../../../../vendor/lucide-react";
import { EmptyState } from "../../../../components/States";
import type {
  CalcMuestraAulasState,
  CalcMuestraFiltroCorteDeclarado,
  CalcMuestraWorkspace,
  CalcMuestraWorkspaceSourceBinding,
  CalcMuestraWorkspaceVariableMapping,
} from "../../../../api/client";
import { fmtInt, rowsFrom } from "../../sharedCore";
import { UNIVERSITY_REQUIRED_VARIABLES } from "../shared/constants";
import {
  ensureUniversitySourceBindings,
  inferUniversityColumn,
  isUniversityUserFacingColumnName,
  universityColumnOptionsBySource,
  universityObservedCategoryRows,
  universityRoleColumnOptions,
  universitySourceGroupForRole,
  type UniversityObservedCategory,
} from "../shared/categorias";
import {
  isUniversityRoleConfirmed,
  universityConfirmedColumn,
  universityNumericColumnSummary,
  universityRoleValueType,
  upsertUniversityVariableMapping,
} from "./variableRoles";
import { FiltrosCorteCard } from "./FiltrosCorteCard";
import { AvisoModulo } from "../shared/AvisoModulo";
import { planInventarioValores } from "../marco/inventarioUnicosModel";
import { VariableMapCard } from "./VariableMapCard";
import { usePerfilesDeBases } from "./usePerfilesDeBases";
import {
  ROLES_DE_DOS_HOJAS,
  columnaDeIdentificador,
  resumenesDesdePerfiles,
  unidadesDelMarco,
  variablesHuerfanas,
} from "./variablesPerfil";
import "./definicion.css";
import "./variablesGrilla.css";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Panel } from "../../../../components/Panel";

/**
 * Separación por HOJA (§ADR 0035 fase 3): las tarjetas de rol se agrupan en dos
 * secciones sin overlap — arriba el estudiante (hoja de matrícula, source_role
 * base_madre), abajo el curso-horario (hoja de catálogo, source_role
 * catalogo_curso_horario). Cada rol cae en su sección por su `source_role`; el
 * orden dentro de cada sección respeta UNIVERSITY_REQUIRED_VARIABLES.
 */
type DefVariablesSourceGroup = "student" | "classroom";

const SECCIONES: Array<{ id: string; titulo: string; descripcion: string; group: DefVariablesSourceGroup }> = [
  {
    id: "estudiante",
    titulo: "Variables del estudiante",
    descripcion: "Columnas de la hoja de matrícula (una fila por estudiante).",
    group: "student",
  },
  {
    id: "curso_horario",
    titulo: "Variables del curso-horario",
    descripcion: "Columnas de la hoja de catálogo de cursos y horarios.",
    group: "classroom",
  },
];

/** Ampliación del "por qué" para los roles donde la description corta no basta. */
const MOTIVO_MOTOR: Record<string, string> = {
  faculty: "Con esta columna la calculadora arma los estratos por facultad y reparte las cuotas de la muestra en proporción al peso real de cada una en la población.",
  sex: "Es el control de cuota: la muestra final debe conservar la composición por sexo de la población, y el cierre estadístico se cuadra por celda facultad × sexo.",
  course_id: "Junto con el horario forma la unidad de selección: el curso-horario que se selecciona al azar y se visita en campo.",
  schedule: "Junto con el curso identifica cada curso-horario seleccionable y permite balancear turnos y planificar la visita en campo.",
  course_schedule_id: "Si la base ya trae un código único de curso-horario (por ejemplo NRC), la calculadora lo usa directamente como unidad de selección sin reconstruirlo.",
};

const BASE_BY_ROLE = new Map(UNIVERSITY_REQUIRED_VARIABLES.map((base) => [base.role, base]));

export function DefVariablesTab({
  workspace,
  aulasState,
  onWorkspace,
}: {
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
}) {
  // Borrador local por rol: columna elegida en el select pero AÚN no confirmada.
  // No se persiste; la verdad durable es workspace.variable_mappings.
  const [draft, setDraft] = useState<Record<string, string>>({});
  // Micro-confirmación: pulso success de 300ms en la tarjeta recién confirmada
  // (solo visual; el estado real vive en variable_mappings).
  const [flashRole, setFlashRole] = useState<string | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  function flash(role: string) {
    window.clearTimeout(flashTimer.current);
    setFlashRole(role);
    flashTimer.current = window.setTimeout(() => setFlashRole(null), 340);
  }

  // §ADR 0035: las opciones de columna de cada rol vienen SOLO de la hoja/fuente
  // de ese rol. Los roles de alumno leen la base madre / MATRICULADO; los de
  // curso-horario, el catálogo / CURSO Y HORARIO. Nunca se mezclan columnas de
  // la otra hoja, aunque exista una homónima (queda desambiguada por hoja).
  const allBindings = ensureUniversitySourceBindings(
    workspace.source_mode ?? "base_madre",
    workspace.source_bindings,
  );
  const referenceBinding = allBindings.find(
    (item: CalcMuestraWorkspaceSourceBinding) => item.role === "referencia_asistencia",
  ) ?? null;

  const columnsBySource = universityColumnOptionsBySource(workspace, aulasState);
  const studentColumns = columnsBySource.student.filter(isUniversityUserFacingColumnName);
  const classroomColumns = columnsBySource.classroom.filter(isUniversityUserFacingColumnName);
  const hasAnyColumns = studentColumns.length > 0 || classroomColumns.length > 0;

  function sourceColumnsFor(sourceRole: string | undefined | null): string[] {
    return universitySourceGroupForRole(sourceRole) === "classroom" ? classroomColumns : studentColumns;
  }

  // Opciones de la tarjeta = columnas de la hoja del rol (vía universityRoleColumnOptions,
  // §3.3.1) más su columna confirmada, para que se renderice aun si el marco cambió y ya
  // no la detecta.
  function columnsForBase(baseVar: CalcMuestraWorkspaceVariableMapping): string[] {
    return universityRoleColumnOptions(
      columnsBySource,
      baseVar.source_role,
      universityConfirmedColumn(workspace.variable_mappings, baseVar.role),
    );
  }

  const frame = aulasState?.frame ?? null;
  const hasFrame = Boolean(frame);
  const populationRows = rowsFrom<Record<string, unknown>>(frame?.population);
  const classroomRows = rowsFrom<Record<string, unknown>>(frame?.aula_frame);

  const observedByRole = universityObservedCategoryRows(workspace, aulasState)
    .reduce<Map<string, UniversityObservedCategory[]>>((acc, row) => {
      const list = acc.get(row.role) ?? [];
      list.push(row);
      acc.set(row.role, list);
      return acc;
    }, new Map());

  const requiredRoles = UNIVERSITY_REQUIRED_VARIABLES.filter((base) => base.required).map((base) => base.role);
  // M9 fase 2: lo que el MOTOR resolvió en el marco vigente, por rol. Solo
  // informa (§3.3.1); la base pisa al catálogo si ambos resolvieron el rol.
  const motorResuelto = (() => {
    const mr = (aulasState?.frame as { mapeo_resuelto?: { base?: Record<string, unknown>; catalogo?: Record<string, unknown> } } | null | undefined)?.mapeo_resuelto;
    const mapa = new Map<string, string>();
    for (const origen of [mr?.catalogo, mr?.base]) {
      for (const [rol, col] of Object.entries(origen ?? {})) {
        if (typeof col === "string" && col.trim()) mapa.set(rol, col.trim());
      }
    }
    return mapa;
  })();
  const confirmedRequired = requiredRoles.filter((role) => isUniversityRoleConfirmed(workspace.variable_mappings, role));
  // Columnas declaradas que el archivo actual ya no tiene: pasa al reemplazar
  // la base por una versión con otros encabezados, y hasta ahora no se decía
  // —la cuenta de confirmadas seguía en verde y el motor moría al construir—.
  // Un rol que puede vivir en las dos hojas (código único de curso-horario,
  // condición del curso) solo se acusa si no está en ninguna.
  const huerfanas = variablesHuerfanas(workspace, aulasState);
  const rolesHuerfanos = new Set(huerfanas.map((h) => h.role));

  // El mismo perfil del archivo que leen el Explorador y el Inventario: cubre
  // las variables cuyas categorías o rango el marco no publica (Edad,
  // Formación, Matriculados). Por estudiante cuando la hoja trae su código.
  const planPerfil = useMemo(() => planInventarioValores(workspace), [workspace]);
  const { perfiles, cargando: leyendoPerfil, error: errorPerfil } = usePerfilesDeBases(planPerfil, { top: 8, unidad: "estudiantes" });
  const resumenes = resumenesDesdePerfiles(planPerfil, perfiles);
  const unidadMarcoPorRol = unidadesDelMarco(aulasState);

  function suggestionFor(role: string) {
    const baseVar = BASE_BY_ROLE.get(role);
    return inferUniversityColumn(role, sourceColumnsFor(baseVar?.source_role));
  }

  function selectValueFor(role: string) {
    if (role in draft) return draft[role];
    const confirmed = universityConfirmedColumn(workspace.variable_mappings, role);
    return confirmed || suggestionFor(role);
  }

  function persistMapping(base: CalcMuestraWorkspaceVariableMapping, column: string) {
    onWorkspace({
      ...workspace,
      variable_mappings: upsertUniversityVariableMapping(workspace.variable_mappings, base, column),
    });
  }

  function handleConfirm(base: CalcMuestraWorkspaceVariableMapping) {
    persistMapping(base, selectValueFor(base.role));
    flash(base.role);
    setDraft((current) => {
      const next = { ...current };
      delete next[base.role];
      return next;
    });
  }

  function handleClear(base: CalcMuestraWorkspaceVariableMapping) {
    persistMapping(base, "");
    setDraft((current) => ({ ...current, [base.role]: "" }));
  }

  function confirmAllSuggestions() {
    let next: CalcMuestraWorkspaceVariableMapping[] = workspace.variable_mappings ?? [];
    for (const base of UNIVERSITY_REQUIRED_VARIABLES) {
      if (isUniversityRoleConfirmed(next, base.role)) continue;
      const suggested = suggestionFor(base.role);
      if (!suggested) continue;
      next = upsertUniversityVariableMapping(next, base, suggested);
    }
    onWorkspace({ ...workspace, variable_mappings: next });
    setDraft({});
  }

  const pendingSuggestions = UNIVERSITY_REQUIRED_VARIABLES.filter((base) =>
    !isUniversityRoleConfirmed(workspace.variable_mappings, base.role) && Boolean(suggestionFor(base.role))
  ).length;

  return (
    <div className="cmv2-defi-variables" data-audit-ready="true">
      <Panel
        className="cmv2-university-variable-map"
        aria-labelledby="cmv2-defi-var-titulo"
        title={<span id="cmv2-defi-var-titulo">Mapeo manual de columnas</span>}
        hint="Confirma qué columna de tu base cumple cada rol. Mientras no confirmes, se usa la sugerencia que ves aquí: lo que muestra esta pantalla es lo que recibe el motor."
        actions={
          <div className="cmv2-defi-var-head-actions">
            <EstadoChip
              tone={confirmedRequired.length === requiredRoles.length ? "success" : "warn"}
              label={`${fmtInt(confirmedRequired.length)} de ${fmtInt(requiredRoles.length)} requeridas confirmadas`}
            />
            {pendingSuggestions > 0 && (
              <button type="button" className="cmv2-defi-var-confirm-all" onClick={confirmAllSuggestions}>
                <ListChecks size={14} />
                Confirmar {fmtInt(pendingSuggestions)} sugerencia{pendingSuggestions === 1 ? "" : "s"}
              </button>
            )}
          </div>
        }
      >

        {huerfanas.length > 0 && (
          <AvisoModulo tone="warn" title="Hay columnas declaradas que tu archivo ya no tiene">
            <p>
              {huerfanas.map((h, i) => (
                <span key={h.role}>
                  {i > 0 ? ", " : null}
                  <strong>{h.label}</strong> → <code>{h.column}</code>
                </span>
              ))}
            </p>
            <p>
              Suele pasar al cambiar la base por una versión nueva con otros encabezados.
              Elige la columna que corresponde en cada tarjeta: mientras no lo hagas, el
              motor no encontrará esos datos al construir el marco.
            </p>
          </AvisoModulo>
        )}


        {/* C1: las dos hojas son secciones independientes (contrato intrinsic). */}
        <div
          className="cmv2-defi-var-hojas"
          data-qa-geometry-group="calc-muestra/variables-hojas"
          data-qa-geometry-contract="intrinsic"
        >
        {SECCIONES.map((seccion) => {
          const bases = UNIVERSITY_REQUIRED_VARIABLES.filter(
            (base) => universitySourceGroupForRole(base.source_role) === seccion.group,
          );
          if (!bases.length) return null;
          return (
            <div key={seccion.id} className="cmv2-defi-var-group" data-sheet={seccion.group}>
              <div className="cmv2-defi-var-group-head">
                <h4>{seccion.titulo}</h4>
                <p className="cmv2-defi-var-group-hint">{seccion.descripcion}</p>
              </div>
              <div
                className="cmv2-defi-var-grid cmv2-uni-stagger"
                data-qa-geometry-group={`calc-variable-${seccion.id}`}
                data-qa-geometry-contract="equal"
              >
                {bases.map((base) => {
                  const valueType = universityRoleValueType(base.role);
                  const selectValue = selectValueFor(base.role);
                  const numericRows = base.role === "enrolled_total" ? classroomRows : populationRows;
                  const numeric = valueType === "numerica"
                    ? universityNumericColumnSummary(numericRows, selectValue, base.role)
                    : null;
                  const confirmada = universityConfirmedColumn(workspace.variable_mappings, base.role);
                  // El perfil es de la columna CONFIRMADA: con otra elegida en el
                  // selector todavía no se ha leído.
                  const perfil = selectValue && selectValue === confirmada ? resumenes.get(base.role) ?? null : null;
                  // §ADR 0035: la condición del curso es la única variable que puede
                  // vivir en cualquiera de las dos hojas (la misma noción está en la
                  // de matrícula y en la de curso-horario, con nombres distintos y
                  // grados de llenado distintos). Le ofrecemos AMBAS hojas, agrupadas
                  // y etiquetadas, para que el usuario elija manualmente la poblada.
                  const esDualHoja = ROLES_DE_DOS_HOJAS.has(base.role);
                  const columnGroups = esDualHoja
                    ? [
                        { label: "Hoja de matrícula", columns: studentColumns },
                        { label: "Hoja de curso-horario", columns: classroomColumns },
                      ].filter((grupo) => grupo.columns.length > 0)
                    : undefined;
                  const sheetNote = esDualHoja
                    ? "Puede estar en la hoja de matrícula o en la de curso-horario. Elige la columna que esté poblada."
                    : undefined;
                  const columnsProp = esDualHoja
                    ? Array.from(new Set([...studentColumns, ...classroomColumns])).sort((a, b) => a.localeCompare(b, "es"))
                    : columnsForBase(base);
                  return (
                    <VariableMapCard
                      key={base.role}
                      base={base}
                      valueType={valueType}
                      columns={columnsProp}
                      columnGroups={columnGroups}
                      sheetNote={sheetNote}
                      suggested={suggestionFor(base.role)}
                      confirmedColumn={confirmada}
                      perfil={perfil}
                      leyendo={leyendoPerfil && Boolean(selectValue) && selectValue === confirmada}
                      errorLectura={selectValue && selectValue === confirmada ? errorPerfil : null}
                      huerfana={rolesHuerfanos.has(base.role)}
                      motorResuelto={motorResuelto.get(base.role) ?? ""}
                      unidadMarco={unidadMarcoPorRol.get(base.role) ?? null}
                      columnaDeIdentificador={columnaDeIdentificador(workspace.variable_mappings, base.role)}
                      selectValue={selectValue}
                      motivoExtra={MOTIVO_MOTOR[base.role]}
                      categories={observedByRole.get(base.role) ?? []}
                      numeric={numeric}
                      hasFrame={hasFrame}
                      flash={flashRole === base.role}
                      onSelect={(value) => setDraft((current) => ({ ...current, [base.role]: value }))}
                      onConfirm={() => handleConfirm(base)}
                      onClear={() => handleClear(base)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
        </div>

        {!hasAnyColumns && (
          <EmptyState
            variant="inline"
            icon={<Database size={18} />}
            title="Sin columnas detectadas todavía"
            hint="Cuando cargues o construyas el marco en Fuentes, estas tarjetas propondrán columnas para que las confirmes. Mientras tanto puedes dejar preparado qué datos espera el estudio."
          />
        )}
      </Panel>
      {/* ADR 0060 · los filtros de corte van en su propio panel, después del
          mapeo (oleada 3b, 5.9): pertenecen al instrumento del estudio previo,
          no a la base madre ni al catálogo. */}
      <FiltrosCorteCard
        binding={referenceBinding}
        filtros={referenceBinding?.filtros_corte ?? []}
        onChange={(filtros: CalcMuestraFiltroCorteDeclarado[]) => {
          if (!referenceBinding) return;
          onWorkspace({
            ...workspace,
            source_bindings: allBindings.map((item: CalcMuestraWorkspaceSourceBinding) =>
              (item.id === referenceBinding.id ? { ...item, filtros_corte: filtros } : item)),
          });
        }}
      />
    </div>
  );
}
