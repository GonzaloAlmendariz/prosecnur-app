/**
 * Lo que la pestaña Variables sabe de cada columna mapeada (checklist QA aulas
 * o3b, ítem 5).
 *
 * El marco construido solo publica categorías de algunos roles
 * (`frame.category_profiles`: facultad, carrera, sexo, nivel, condición…) y ya
 * no trae las filas de la población, así que Edad, Formación y Matriculados
 * decían "sin valores" mientras el Explorador y el Inventario los leían. Esos
 * dos leen el ARCHIVO declarado con explorar-base; aquí se usa el mismo perfil y
 * el mismo plan (`planInventarioValores`), cruzando por el nombre exacto de la
 * columna en su hoja. Si el perfil no trae la columna, no se inventa nada.
 */
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../api/calcMuestraExploradorBase";
import { ROLES_DE_DOS_HOJAS, type PlanInventarioValores } from "../marco/inventarioUnicosModel";
import { universityColumnOptionsBySource, universitySourceGroupForRole } from "../shared/categorias";
import { UNIVERSITY_REQUIRED_VARIABLES } from "../shared/constants";
import type { UniversityOrphanMapping } from "../shared/mapeoEfectivo";
import type { UniversityNumericSummary } from "./variableRoles";

export type ResumenDeVariable = {
  /**
   * `leida`: el perfil trae la columna. Lo que no llega deja rastro propio en
   * vez de caer en "sin categorías": `sin-hoja` (la hoja no respondió),
   * `sin-columna` (respondió sin esa columna) y `sin-archivo` (ninguna hoja
   * declarada la trae).
   */
  estado: "leida" | "sin-hoja" | "sin-columna" | "sin-archivo";
  /** Categorías con su conteo, de mayor a menor, tal como las publica el perfil. */
  categorias: Array<{ clave: string; n: number }>;
  /** Valores distintos que no caben en `categorias`. */
  restantes: number;
  numerica: UniversityNumericSummary;
};

const SIN_DATOS = { categorias: [], restantes: 0, numerica: null } as const;

/** Resumen por rol, del perfil de la hoja que trae la columna mapeada. */
export function resumenesDesdePerfiles(
  plan: PlanInventarioValores,
  perfiles: Record<string, ExploradorBasePerfil | undefined>,
): Map<string, ResumenDeVariable> {
  const out = new Map<string, ResumenDeVariable>();
  for (const peticion of plan.peticiones) {
    const perfil = perfiles[peticion.clave];
    for (const item of peticion.columnas) {
      if (!perfil) {
        out.set(item.rol, { estado: "sin-hoja", ...SIN_DATOS, categorias: [] });
        continue;
      }
      const col = perfil.columnas.find((c) => c.columna === item.columna);
      if (!col) {
        out.set(item.rol, { estado: "sin-columna", ...SIN_DATOS, categorias: [] });
        continue;
      }
      out.set(item.rol, {
        estado: "leida",
        categorias: col.tipo === "categorica" ? col.categorias : [],
        restantes: col.tipo === "categorica" ? Math.max(0, col.distintos - col.categorias.length) : 0,
        numerica: col.tipo === "numerica" && col.resumen
          ? { count: col.conDato, min: col.resumen.min, max: col.resumen.max, mean: col.resumen.media }
          : null,
      });
    }
  }
  for (const item of plan.sinArchivo) out.set(item.rol, { estado: "sin-archivo", ...SIN_DATOS, categorias: [] });
  return out;
}

export { ROLES_DE_DOS_HOJAS };

/**
 * Variables cuya columna confirmada ya no está en ninguna de las hojas donde
 * ese rol puede vivir. Sin columnas conocidas para esa fuente no se acusa a
 * nadie: un binding recién declarado todavía no trae diagnósticos de hoja.
 */
export function variablesHuerfanas(
  workspace: CalcMuestraWorkspace,
  aulasState: CalcMuestraAulasState | null,
): UniversityOrphanMapping[] {
  const porHoja = universityColumnOptionsBySource(workspace, aulasState);
  const out: UniversityOrphanMapping[] = [];
  for (const base of UNIVERSITY_REQUIRED_VARIABLES) {
    const column = (workspace.variable_mappings ?? []).find((m) => m.role === base.role)?.column?.trim() ?? "";
    if (!column) continue;
    const propia = universitySourceGroupForRole(base.source_role) === "classroom" ? porHoja.classroom : porHoja.student;
    // Un rol de dos hojas solo falta si no está en ninguna.
    const candidatas = ROLES_DE_DOS_HOJAS.has(base.role) ? [...porHoja.student, ...porHoja.classroom] : propia;
    if (!candidatas.length || candidatas.includes(column)) continue;
    out.push({ role: base.role, label: base.label, column, source_role: base.source_role ?? "" });
  }
  return out;
}
