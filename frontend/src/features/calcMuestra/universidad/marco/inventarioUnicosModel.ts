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
import { rowsFrom, safeNumber } from "../../sharedCore";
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
      detalle: texto(issue.detail),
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

export type ColumnaInventario = { rol: string; rotulo: string; columna: string };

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
    const candidatos = CANDIDATOS[grupo]
      .map((rol) => bindings.find((b) => b.role === rol))
      .filter((b): b is CalcMuestraWorkspaceSourceBinding => Boolean(b));
    // Se cruza por nombre de columna en la hoja declarada. Si la hoja no
    // publicó sus columnas, se le pregunta al primer candidato y la respuesta
    // dirá si la trae.
    const binding = candidatos.find((b) => columnasDeHoja(b).includes(columna))
      ?? candidatos.find((b) => columnasDeHoja(b).length === 0);
    const item: ColumnaInventario = { rol: mapping.role, rotulo: mapping.label, columna };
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
  estado: "leida" | "pendiente" | "fuera-de-hoja" | "sin-archivo";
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
        filas.push({ ...item, ...vacia, estado: "fuera-de-hoja" });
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
