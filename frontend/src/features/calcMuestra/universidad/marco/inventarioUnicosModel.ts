/**
 * Lógica de dominio (pura, testeable) del Inventario de únicos de la fase Datos.
 * La base cruda de una universidad se REPITE: un mismo curso-horario aparece en
 * varias filas (más de un docente/carrera) y un mismo alumno aparece una vez por
 * cada curso-horario en que está matriculado. Este modelo colapsa esas filas a
 * dos conteos de únicos —alumnos y cursos-horario— para que el usuario valide la
 * base ANTES de aplicar criterios. Todo sale del `frame` del motor; el .tsx solo
 * presenta.
 */
import type {
  CalcMuestraAulasState,
  CalcMuestraWorkspace,
  CalcMuestraWorkspaceSourceBinding,
} from "../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../api/calcMuestraExploradorBase";
import {
  sourceBindingSelectedSheet,
  universitySourceGroupForRole,
  type UniversityColumnSourceGroup,
} from "../shared/categorias";
import { fmtPct, rowsFrom, safeNumber } from "../../sharedCore";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { frameAuditNumber } from "../shared/frame";
import { classroomRowNumber } from "../shared/format";

type CalcMuestraAulasFrame = NonNullable<CalcMuestraAulasState["frame"]>;

/** Elegibles por curso-horario en `aula_frame` (una matrícula alumno × CH). */
const CH_ELIGIBLE_KEYS = ["eligible_n", "elegibles", "n_elegibles", "students_n"];

/** Una vía del embudo de deduplicación (filas crudas → unidades únicas). */
export type DedupTrack = {
  /** Unidades únicas tras el colapso. */
  unicos: number;
  /** Filas de la base que se consolidaron (filas − únicos, nunca negativo). */
  colapso: number;
  /** Razón filas/unidad (cuántas filas crudas por unidad única; 0 si no computable). */
  filasPorUnidad: number;
  /** Fracción que representan los únicos sobre las filas crudas (0..1). */
  fraccionUnica: number;
};

export type InventarioUnicos = {
  /** Hay al menos un conteo con el que trabajar. */
  hasData: boolean;
  /** Filas leídas de la base cruda (antes de dedup y filtros). */
  filasLeidas: number;
  /** Colapso por estudiante. */
  alumnos: DedupTrack;
  /** Colapso por curso-horario. */
  cursosHorario: DedupTrack;
  /** Matrículas elegibles (alumno × curso-horario) agregadas del marco; 0 si no computable. */
  matriculasElegibles: number;
  /** Matrículas elegibles por alumno único (cursos-horario elegibles medios por alumno). */
  matriculasPorAlumno: number;
};

function track(filas: number, unicos: number): DedupTrack {
  const unidades = Math.max(0, unicos);
  const colapso = filas > unidades ? filas - unidades : 0;
  const filasPorUnidad = unidades > 0 && filas > 0 ? filas / unidades : 0;
  const fraccionUnica = filas > 0 ? Math.min(1, unidades / filas) : 0;
  return { unicos: unidades, colapso, filasPorUnidad, fraccionUnica };
}

/**
 * Deriva el inventario de únicos del frame. Prioriza los agregados autoritativos
 * del perfil (universo / aulas_totales) y cae a la longitud cruda de
 * `population_pool` / `aula_frame` para frames antiguos sin perfil.
 */
export function computeInventarioUnicos(
  frame: CalcMuestraAulasFrame | null | undefined,
): InventarioUnicos {
  if (!frame) {
    const vacio = track(0, 0);
    return {
      hasData: false,
      filasLeidas: 0,
      alumnos: vacio,
      cursosHorario: vacio,
      matriculasElegibles: 0,
      matriculasPorAlumno: 0,
    };
  }
  const perfil = frame.perfil ?? null;
  const filasLeidas = frameAuditNumber(frame, "input_rows");
  const aulaRows = rowsFrom<Record<string, unknown>>(frame.aula_frame);
  const alumnosUnicos = safeNumber(perfil?.universo, 0) || rowsFrom(frame.population_pool).length;
  const cursosHorarioUnicos = safeNumber(perfil?.aulas_totales, 0) || aulaRows.length;
  const matriculasElegibles = aulaRows.reduce(
    (acc, row) => acc + Math.max(0, classroomRowNumber(row, CH_ELIGIBLE_KEYS)),
    0,
  );
  const matriculasPorAlumno = alumnosUnicos > 0 ? matriculasElegibles / alumnosUnicos : 0;
  const hasData = filasLeidas > 0 || alumnosUnicos > 0 || cursosHorarioUnicos > 0;
  return {
    hasData,
    filasLeidas,
    alumnos: track(filasLeidas, alumnosUnicos),
    cursosHorario: track(filasLeidas, cursosHorarioUnicos),
    matriculasElegibles,
    matriculasPorAlumno,
  };
}

/* ---------------------------------------------------------------------------
 * Oleada 3b, 5.8: Consistencia.
 *
 * Tres lecturas puras del marco y del workspace, sin cifras nuevas: el embudo
 * de coincidencia y los hallazgos salen de `frame.relation_audit`; el plan del
 * inventario por columna dice qué pedirle a explorar-base y a qué hoja, solo
 * para las columnas mapeadas. Las filas con llave repetida no se cuentan aquí
 * (D21): el motor no las publica.
 * ------------------------------------------------------------------------- */

export type FilaEmbudoCoincidencia = {
  id: "emparejados" | "base" | "catalogo";
  rotulo: string;
  n: number;
  /** Ancho de la barra contra la fila mayor (0..1). */
  fraccion: number;
};

export function embudoCoincidencia({
  matched,
  baseOnly,
  catalogOnly,
}: {
  matched: number;
  baseOnly: number;
  catalogOnly: number;
}): FilaEmbudoCoincidencia[] {
  const filas: Array<Omit<FilaEmbudoCoincidencia, "fraccion">> = [
    { id: "emparejados", rotulo: "Emparejados", n: Math.max(0, matched) },
    { id: "base", rotulo: "Solo en la base principal", n: Math.max(0, baseOnly) },
    { id: "catalogo", rotulo: "Solo en el catálogo", n: Math.max(0, catalogOnly) },
  ];
  const mayor = Math.max(0, ...filas.map((fila) => fila.n));
  return filas
    .map((fila) => ({ ...fila, fraccion: mayor > 0 ? fila.n / mayor : 0 }))
    .sort((a, b) => b.n - a.n);
}

export type HallazgoRelacion = {
  codigo: string;
  severidad: string;
  titulo: string;
  detalle: string;
  ejemplos: string[];
};

/** Qué vista previa del motor ilustra cada código de hallazgo. */
const VISTA_PREVIA_DE: Record<string, string> = {
  aulas_base_sin_catalogo: "unmatched_base_preview",
  sin_empate_catalogo: "unmatched_base_preview",
  empate_bajo_catalogo: "unmatched_base_preview",
  catalogo_fuera_de_base: "catalog_only_preview",
  catalogo_llaves_duplicadas: "duplicate_catalog_preview",
};

/** Una vista previa que ningún hallazgo reclama entra como fila propia. */
const HALLAZGO_DE_VISTA_PREVIA: Record<string, { codigo: string; titulo: string }> = {
  unmatched_base_preview: {
    codigo: "aulas_base_sin_catalogo",
    titulo: "Cursos-horario de la base sin ficha en el catálogo",
  },
  catalog_only_preview: {
    codigo: "catalogo_fuera_de_base",
    titulo: "Cursos-horario del catálogo sin matrícula en la base",
  },
  duplicate_catalog_preview: {
    codigo: "catalogo_llaves_duplicadas",
    titulo: "Códigos de curso-horario repetidos en el catálogo",
  },
};

function texto(value: unknown): string {
  const v = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function listaDeTexto(value: unknown): string[] {
  if (value == null) return [];
  const items = Array.isArray(value) ? value : [value];
  return items.map(texto).filter(Boolean);
}

/**
 * Porcentaje de coincidencia con el formato del resto de la pestaña: "99.9 %",
 * con espacio antes del signo (es-PE). Conserva los bordes honestos de
 * `fmtPct`: nunca redondea 5,262 de 5,263 a "100.0 %".
 */
export function porcentajeDeCoincidencia(tasa: number): string {
  if (!Number.isFinite(tasa)) return "sin llave";
  return fmtPct(Math.max(0, Math.min(1, tasa))).replace(/%$/, " %");
}

function cifraDe(relation: Record<string, unknown>, clave: string): number | null {
  const v = Array.isArray(relation[clave]) && (relation[clave] as unknown[]).length === 1
    ? (relation[clave] as unknown[])[0]
    : relation[clave];
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * El detalle de los hallazgos con cifra se escribe aquí, con las cifras que
 * publica el motor en el mismo `relation_audit`: el texto del motor no separa
 * miles ni concuerda el número ("1 cursos-horario … no tienen"). Sin la cifra,
 * o con un código que no se conoce, queda el texto del motor tal cual.
 */
function detalleDeHallazgo(codigo: string, relation: Record<string, unknown>, delMotor: string): string {
  const ch = (n: number) => formatoConteoDe(n, "curso-horario", "cursos-horario");
  const uno = (n: number, singular: string, plural: string) => (Math.round(n) === 1 ? singular : plural);
  if (codigo === "aulas_base_sin_catalogo") {
    const n = cifraDe(relation, "unmatched_base_classrooms");
    if (n != null && n > 0) {
      return `${ch(n)} de la base principal no ${uno(n, "tiene", "tienen")} fila equivalente en el catálogo.`;
    }
  }
  if (codigo === "catalogo_fuera_de_base") {
    const n = cifraDe(relation, "catalog_only_classrooms");
    if (n != null && n > 0) {
      return `${ch(n)} del catálogo no ${uno(n, "está", "están")} en la población leída; se ${uno(n, "trata", "tratan")} como contexto, no como marco.`;
    }
  }
  if (codigo === "catalogo_llaves_duplicadas") {
    const n = cifraDe(relation, "duplicate_catalog_keys");
    if (n != null && n > 0) {
      return `${ch(n)} ${uno(n, "aparece", "aparecen")} más de una vez en el catálogo; se usa el valor más frecuente para completar docente y contacto.`;
    }
  }
  if (codigo === "empate_bajo_catalogo") {
    const tasa = cifraDe(relation, "match_rate_classrooms");
    if (tasa != null) {
      return `Solo ${porcentajeDeCoincidencia(tasa)} de los cursos-horario de la base principal empatan con el catálogo.`;
    }
  }
  // Código desconocido: el texto del motor va tal cual. Reformatear sus
  // números rompería códigos como "DER268-0901".
  return delMotor;
}

export function hallazgosDeRelacion(relation: Record<string, unknown>): HallazgoRelacion[] {
  const issues = Array.isArray(relation.issues)
    ? relation.issues.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    : [];
  const reclamadas = new Set<string>();
  const out: HallazgoRelacion[] = issues.map((issue) => {
    const codigo = texto(issue.code);
    const clave = VISTA_PREVIA_DE[codigo];
    if (clave) reclamadas.add(clave);
    return {
      codigo,
      severidad: texto(issue.severity) || "media",
      titulo: texto(issue.title),
      detalle: detalleDeHallazgo(codigo, relation, texto(issue.detail)),
      ejemplos: clave ? listaDeTexto(relation[clave]) : [],
    };
  });
  for (const [clave, meta] of Object.entries(HALLAZGO_DE_VISTA_PREVIA)) {
    if (reclamadas.has(clave)) continue;
    const ejemplos = listaDeTexto(relation[clave]);
    if (!ejemplos.length) continue;
    out.push({ codigo: meta.codigo, severidad: "media", titulo: meta.titulo, detalle: "", ejemplos });
  }
  return out;
}

export type ColumnaInventario = {
  rol: string;
  rotulo: string;
  columna: string;
  /** La hoja declarada publica esta columna entre sus encabezados. */
  enHoja?: boolean;
};

export type PeticionInventario = {
  /** fileId y hoja: identifican la respuesta. */
  clave: string;
  fileId: string;
  sheet: string;
  columnas: ColumnaInventario[];
};

export type PlanInventarioValores = {
  peticiones: PeticionInventario[];
  /** Columnas mapeadas que ninguna hoja declarada trae. */
  sinArchivo: ColumnaInventario[];
};

/**
 * Roles que pueden vivir en cualquiera de las dos hojas: la condición del curso
 * y el código único de curso-horario (con dos bases suele venir en el catálogo,
 * y el motor lo resuelve allí). Para ellos se busca en las dos hojas.
 */
export const ROLES_DE_DOS_HOJAS = new Set<string>(["condicion_curso", "course_schedule_id"]);

/** Bindings candidatos por hoja del rol, en orden de preferencia. */
const CANDIDATOS: Record<UniversityColumnSourceGroup, string[]> = {
  student: ["base_madre", "estudiantes", "inscripciones"],
  classroom: ["catalogo_curso_horario", "base_madre", "estudiantes"],
};

function columnasDeHoja(binding: CalcMuestraWorkspaceSourceBinding): string[] {
  const hoja = sourceBindingSelectedSheet(binding);
  const diagnostics = rowsFrom<{ name?: string; columns_sample?: unknown }>(binding.sheet_diagnostics);
  const activa = diagnostics.find((item) => item.name === hoja) ?? diagnostics[0];
  return rowsFrom<string>(activa?.columns_sample).filter((c) => typeof c === "string");
}

export function planInventarioValores(workspace: CalcMuestraWorkspace): PlanInventarioValores {
  const bindings = (workspace.source_bindings ?? []).filter((b) => String(b.file_id ?? "").trim());
  const peticiones = new Map<string, PeticionInventario>();
  const sinArchivo: ColumnaInventario[] = [];
  const vistas = new Set<string>();
  for (const mapping of workspace.variable_mappings ?? []) {
    const columna = String(mapping.column ?? "").trim();
    if (!columna) continue;
    const grupo = universitySourceGroupForRole(mapping.source_role);
    const roles = ROLES_DE_DOS_HOJAS.has(mapping.role)
      ? [...new Set([...CANDIDATOS[grupo], ...CANDIDATOS.student, ...CANDIDATOS.classroom])]
      : CANDIDATOS[grupo];
    const candidatos = roles
      .map((rol) => bindings.find((b) => b.role === rol))
      .filter((b): b is CalcMuestraWorkspaceSourceBinding => Boolean(b));
    // Se cruza por nombre de columna en la hoja declarada. Si la hoja no
    // publicó sus columnas, se le pregunta al primer candidato y la respuesta
    // dirá si la trae.
    const binding = candidatos.find((b) => columnasDeHoja(b).includes(columna))
      ?? candidatos.find((b) => columnasDeHoja(b).length === 0);
    const item: ColumnaInventario = {
      rol: mapping.role,
      rotulo: mapping.label,
      columna,
      enHoja: Boolean(binding && columnasDeHoja(binding).includes(columna)),
    };
    if (!binding) {
      sinArchivo.push(item);
      continue;
    }
    const fileId = String(binding.file_id).trim();
    const sheet = sourceBindingSelectedSheet(binding);
    const clave = `${fileId}::${sheet}`;
    if (vistas.has(`${clave}::${columna}`)) continue;
    vistas.add(`${clave}::${columna}`);
    const peticion = peticiones.get(clave) ?? { clave, fileId, sheet, columnas: [] };
    peticion.columnas.push(item);
    peticiones.set(clave, peticion);
  }
  return { peticiones: [...peticiones.values()], sinArchivo };
}

export type FilaInventarioValores = ColumnaInventario & {
  /** `sin-perfil`: la hoja trae la columna y el motor no la perfila (columna
   *  identificadora, de dato personal o vacía, `.cm_expl_columna_identificadora`). */
  estado: "leida" | "pendiente" | "fuera-de-hoja" | "sin-perfil" | "sin-archivo";
  tipo: "numerica" | "categorica" | null;
  unicos: number | null;
  vacios: number | null;
  masFrecuente: string | null;
};

export function filasInventarioValores(
  plan: PlanInventarioValores,
  perfiles: Record<string, ExploradorBasePerfil | undefined>,
): FilaInventarioValores[] {
  const vacia = { tipo: null, unicos: null, vacios: null, masFrecuente: null };
  const filas: FilaInventarioValores[] = [];
  for (const peticion of plan.peticiones) {
    const perfil = perfiles[peticion.clave];
    for (const item of peticion.columnas) {
      if (!perfil) {
        filas.push({ ...item, ...vacia, estado: "pendiente" });
        continue;
      }
      const col = perfil.columnas.find((c) => c.columna === item.columna);
      if (!col) {
        filas.push({ ...item, ...vacia, estado: item.enHoja ? "sin-perfil" : "fuera-de-hoja" });
        continue;
      }
      filas.push({
        ...item,
        estado: "leida",
        tipo: col.tipo,
        unicos: col.distintos,
        vacios: col.sinDato,
        masFrecuente: col.tipo === "categorica" ? col.categorias[0]?.clave ?? null : null,
      });
    }
  }
  for (const item of plan.sinArchivo) filas.push({ ...item, ...vacia, estado: "sin-archivo" });
  return filas;
}
