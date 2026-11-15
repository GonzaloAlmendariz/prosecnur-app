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
import type { CalcMuestraAulasState, CalcMuestraWorkspace, CalcMuestraWorkspaceVariableMapping } from "../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../api/calcMuestraExploradorBase";
import { ROLES_DE_DOS_HOJAS, type PlanInventarioValores } from "../marco/inventarioUnicosModel";
import {
  universityColumnOptionsBySource,
  universitySourceGroupForRole,
  type UniversityObservedCategory,
} from "../shared/categorias";
import { UNIVERSITY_REQUIRED_VARIABLES } from "../shared/constants";
import type { UniversityOrphanMapping } from "../shared/mapeoEfectivo";
import { normalizeColumnName } from "../shared/format";
import { fmtInt, rowsFrom } from "../../sharedCore";
import {
  UNIVERSITY_IDENTIFIER_ROLES,
  universityRoleValueType,
  type UniversityNumericSummary,
  type UniversityVariableValueType,
} from "./variableRoles";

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
  /** Unidad en que cuenta el perfil: estudiantes distintos o filas de la hoja. */
  unidad?: "estudiantes" | "filas";
  /** Hoja leída, para nombrar la base cuando se cuentan filas. */
  hoja?: string;
  /** Con dato, en la misma unidad que las categorías. */
  total?: number;
  /** Suma de todas las categorías, también las que no se listan. */
  suma?: number;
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
      const categorica = col.tipo === "categorica";
      out.set(item.rol, {
        estado: "leida",
        unidad: perfil.unidad,
        hoja: perfil.sheet || peticion.sheet,
        total: col.conDato,
        suma: categorica
          ? col.categorias.reduce((acc, c) => acc + c.n, 0) + (col.otras?.n ?? 0)
          : undefined,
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

/* ---------------------------------------------------------------------------
 * QA final de aulas (2026-11-15), ítem 2: la base de cada tarjeta.
 *
 * En la misma pantalla convivían tres bases sin rótulo: Facultad y Sexo
 * contaban la población objetivo (el marco publica `category_profiles` sobre
 * `population`), Formación contaba estudiantes del archivo y Condición contaba
 * filas de matrícula (`unit_label = "filas leídas"`). La pestaña Variables
 * describe columnas del archivo, así que la base común es el perfil del
 * archivo (el mismo de Explorador e Inventario: estudiantes distintos en la
 * hoja de matrícula, filas en la de curso-horario). Lo que el perfil no
 * resume como categorías (Ciclo llega como numérica) cae a lo que publica el
 * marco, y la tarjeta dice esa otra base en vez de esconderla.
 *
 * Contar estudiantes por categoría tiene una consecuencia que se declara: un
 * estudiante con dos valores en la misma columna cuenta en los dos, y la suma
 * pasa el total (Formación: 29,086 sobre 29,083).
 * ------------------------------------------------------------------------- */

/**
 * Filas de categorías que muestra una tarjeta de Variables; el resto va en
 * "+N" (datos aulas 2026-11-15, ítem 2). Con ocho píldoras que envolvían, una
 * columna de veinte facultades estiraba su fila de la grilla y dejaba huecos en
 * las tarjetas vecinas; con un número fijo de filas todas miden lo mismo.
 */
export const FILAS_DE_CATEGORIAS = 4;

export type ChipDeCategoria = { clave: string; titulo: string; rotulo: string; n: number };

export type CifrasDeTarjeta = {
  chips: ChipDeCategoria[];
  /** Categorías que no se listan. */
  mas: number;
  numerica: UniversityNumericSummary;
  /** Qué cuentan las cifras de la tarjeta; null si no hay cifras. */
  base: string | null;
  /** Las categorías suman más que el total porque un estudiante tiene varias. */
  multivalor: boolean;
  /** Aviso de valores imposibles para el rol (una edad negativa). */
  fueraDeRango: string | null;
};

/** Roles numéricos que no admiten valores negativos, con el nombre del valor en plural. */
const SIN_NEGATIVOS: Record<string, string> = {
  age: "edades negativas",
  enrolled_total: "matriculados negativos",
};

function baseDelPerfil(perfil: ResumenDeVariable): string {
  if (perfil.unidad === "estudiantes") return "Estudiantes del archivo";
  return perfil.hoja ? `Filas de la hoja ${perfil.hoja}` : "Filas del archivo";
}

/** Base de lo que publica el marco, según el `unit_label` de su perfil. */
export function baseDelMarco(unidad: string | null | undefined): string | null {
  const u = String(unidad ?? "").trim().toLowerCase();
  if (!u) return null;
  if (u.includes("estudiante") || u.includes("elegible")) return "Estudiantes de la población objetivo";
  if (u.includes("aula") || u.includes("curso-horario")) return "Cursos-horario del marco";
  if (u.includes("fila") || u.includes("registro")) return "Filas de matrícula";
  return null;
}

/** `unit_label` de `frame.category_profiles` por rol. */
export function unidadesDelMarco(aulasState: CalcMuestraAulasState | null): Map<string, string> {
  const filas = rowsFrom<Record<string, unknown>>(
    (aulasState?.frame as Record<string, unknown> | null | undefined)?.category_profiles,
  );
  const out = new Map<string, string>();
  for (const fila of filas) {
    const rol = typeof fila.role === "string" ? fila.role.trim() : "";
    const unidad = typeof fila.unit_label === "string" ? fila.unit_label.trim() : "";
    if (rol && unidad && !out.has(rol)) out.set(rol, unidad);
  }
  return out;
}

export function cifrasDeTarjeta({
  role,
  valueType,
  categories,
  unidadMarco,
  perfil,
  numeric,
}: {
  role: string;
  valueType: UniversityVariableValueType;
  /** Categorías que publica el marco (`category_profiles`). */
  categories: UniversityObservedCategory[];
  /** `unit_label` del marco para el rol. */
  unidadMarco?: string | null;
  perfil: ResumenDeVariable | null;
  /** Resumen numérico sobre las filas del marco (población o cursos-horario). */
  numeric: UniversityNumericSummary;
}): CifrasDeTarjeta {
  const vacio: CifrasDeTarjeta = { chips: [], mas: 0, numerica: null, base: null, multivalor: false, fueraDeRango: null };
  if (valueType === "categorica") {
    if (perfil?.estado === "leida" && perfil.categorias.length > 0) {
      const multivalor = perfil.unidad === "estudiantes"
        && perfil.suma != null && perfil.total != null && perfil.suma > perfil.total;
      return {
        ...vacio,
        chips: perfil.categorias.slice(0, FILAS_DE_CATEGORIAS).map((c) => ({ clave: c.clave, titulo: c.clave, rotulo: c.clave, n: c.n })),
        mas: Math.max(0, perfil.categorias.length - FILAS_DE_CATEGORIAS) + perfil.restantes,
        base: baseDelPerfil(perfil),
        multivalor,
      };
    }
    if (categories.length > 0) {
      return {
        ...vacio,
        chips: categories.slice(0, FILAS_DE_CATEGORIAS).map((c) => ({ clave: `${c.role}-${c.raw}`, titulo: c.raw, rotulo: c.label, n: c.count })),
        mas: Math.max(0, categories.length - FILAS_DE_CATEGORIAS),
        base: baseDelMarco(unidadMarco),
      };
    }
    return vacio;
  }
  if (valueType === "numerica") {
    const delMarco = numeric;
    const numerica = delMarco ?? perfil?.numerica ?? null;
    if (!numerica) return vacio;
    const base = delMarco
      ? role === "enrolled_total" ? "Cursos-horario del marco" : "Estudiantes de la población objetivo"
      : perfil ? baseDelPerfil(perfil) : null;
    const imposible = SIN_NEGATIVOS[role];
    return {
      ...vacio,
      numerica,
      base,
      fueraDeRango: imposible && numerica.min < 0 ? `Hay ${imposible} (mínimo ${fmtInt(numerica.min)}).` : null,
    };
  }
  return vacio;
}

/* ---------------------------------------------------------------------------
 * QA final, ítem 8: "Nivel del curso" quedó confirmado sobre la columna
 * "Curso", la misma del código de curso. La sugerencia del front ya propone
 * "Nivel del curso" (sinónimo exacto `niveldelcurso`); la columna equivocada
 * viene guardada en el proyecto. Un rol que describe (categórico o numérico)
 * sobre la columna de un identificador no describe nada, y la tarjeta lo dice.
 * ------------------------------------------------------------------------- */

/** Rótulo del rol identificador que usa la misma columna que `role`; null si ninguno. */
export function columnaDeIdentificador(
  mappings: CalcMuestraWorkspaceVariableMapping[] | undefined,
  role: string,
): string | null {
  if (universityRoleValueType(role) === "identificador") return null;
  const propia = (mappings ?? []).find((m) => m.role === role);
  const columna = normalizeColumnName(propia?.column ?? "");
  if (!columna) return null;
  const otro = (mappings ?? []).find((m) =>
    m.role !== role && UNIVERSITY_IDENTIFIER_ROLES.has(m.role) && normalizeColumnName(m.column ?? "") === columna);
  if (!otro) return null;
  return otro.label?.trim() || UNIVERSITY_REQUIRED_VARIABLES.find((b) => b.role === otro.role)?.label || otro.role;
}
