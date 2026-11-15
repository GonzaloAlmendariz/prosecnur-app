/**
 * Payload PURO de la solicitud de la base (contrato congelado
 * POST /api/calc-muestra/solicitud-dti; el nombre interno conserva "dti" para
 * no mover la ruta, nada visible lo nombra). El documento va a quien administra
 * los datos de la universidad, así que cada fila se escribe para esa persona:
 * nombre de la columna y qué debe traer, sin vocabulario del motor.
 *
 * La lista de roles sale de UNIVERSITY_REQUIRED_VARIABLES (qué es requerido y de
 * qué hoja se lee) más los dos contactos del docente que el motor lee de la hoja
 * de cursos-horario sin tener rol en Variables (`teacher_email`,
 * `teacher_phone`, ver `.cm_aulas_config_mapping`). Los roles del docente van a
 * su propia hoja de la solicitud; el motor los sigue leyendo del curso-horario,
 * y así lo dice la línea de esa hoja. Función pura con test; el botón solo la
 * consume.
 */
import type { CalcMuestraSolicitudDtiVariable } from "../../../../api/client";
import { UNIVERSITY_REQUIRED_VARIABLES } from "../shared/constants";

/** Hojas de la solicitud (el motor las reconoce por nombre). */
export const HOJAS_SOLICITUD = {
  estudiantes: "Estudiantes",
  cursosHorario: "Cursos-horario",
  docentes: "Docentes",
} as const;

/** Roles del docente: la hoja "Docentes" de la solicitud. */
const ROLES_DOCENTE = new Set(["teacher", "teacher_email", "teacher_phone", "teacher_type"]);

/** Hoja por la fuente de la que el motor lee el rol. */
const HOJA_POR_SOURCE_ROLE: Record<string, string> = {
  base_madre: HOJAS_SOLICITUD.estudiantes,
  estudiantes: HOJAS_SOLICITUD.estudiantes,
  catalogo_curso_horario: HOJAS_SOLICITUD.cursosHorario,
};

/**
 * Roles que el motor completa desde el catálogo por curso-horario aunque en
 * Variables se mapeen en la matrícula (`.cm_aulas_enrich_criterios_desde_catalogo`
 * rellena la sede por llave de aula): son atributos del curso-horario.
 */
const HOJA_POR_ROL: Record<string, string> = {
  campus: HOJAS_SOLICITUD.cursosHorario,
};

/**
 * Identificación del curso-horario, la llave con la que el motor une la
 * matrícula con el catálogo (`.cm_aulas_catalog_keys` -> `.cm_aulas_classroom_id`):
 * el código único de curso-horario si viene; si no, curso x sección x horario.
 * Va en las dos hojas, primero y en este orden.
 */
const ROLES_LLAVE = ["course_schedule_id", "course_id", "section", "schedule"] as const;
const HOJAS_CON_LLAVE = [HOJAS_SOLICITUD.estudiantes, HOJAS_SOLICITUD.cursosHorario];

/** Contactos del docente que el motor lee del curso-horario y no tienen rol en Variables. */
const CONTACTOS_DOCENTE = [
  { role: "teacher_email", required: false, source_role: "catalogo_curso_horario" },
  { role: "teacher_phone", required: false, source_role: "catalogo_curso_horario" },
] as const;

/** Nombre y descripción de cada rol para quien entrega la base. */
const REDACCION_SOLICITUD: Record<string, { label: string; descripcion: string }> = {
  student_id: { label: "Código de estudiante", descripcion: "Identifica al estudiante en cada fila. Se usa solo para controlar duplicados y cobertura; no aparece en los resultados." },
  faculty: { label: "Facultad", descripcion: "Facultad a la que pertenece el estudiante." },
  campus: { label: "Sede o campus", descripcion: "Sede donde se dicta el curso-horario." },
  program: { label: "Programa o carrera", descripcion: "Carrera del estudiante dentro de su facultad." },
  sex: { label: "Sexo", descripcion: "Sexo del estudiante." },
  level: { label: "Ciclo, nivel o año", descripcion: "Avance académico del estudiante." },
  formation: { label: "Formación", descripcion: "Nivel formativo del estudiante (pregrado, maestría u otro)." },
  age: { label: "Edad", descripcion: "Edad del estudiante, en años." },
  course_schedule_id: { label: "Código de curso-horario", descripcion: "Identificador único del curso-horario (por ejemplo, el NRC), si la institución lo maneja. Cuando viene, es el que une las hojas de estudiantes y de cursos-horario." },
  course_id: { label: "Código de curso", descripcion: "Código del curso. Sin código de curso-horario, el código de curso, la sección y el horario identifican cada curso-horario y unen las dos hojas." },
  section: { label: "Sección", descripcion: "Sección o grupo del curso, si la institución la usa para distinguir cursos-horario." },
  schedule: { label: "Horario", descripcion: "Día y hora de las sesiones del curso-horario." },
  condition: { label: "Condición del estudiante", descripcion: "Condición que define si el estudiante pertenece a la población del estudio (por ejemplo, regular)." },
  course_name: { label: "Nombre del curso", descripcion: "Nombre del curso." },
  course_level: { label: "Nivel del curso", descripcion: "Nivel o ciclo en que se ubica el curso, no el del estudiante." },
  classroom: { label: "Salón", descripcion: "Salón o ambiente donde se dicta el curso-horario." },
  modality: { label: "Modalidad", descripcion: "Presencial, virtual o mixta." },
  session_type: { label: "Tipo de curso", descripcion: "Tipo de curso o sesión, desagregado (teórico, teórico-práctico, teórico-laboratorio, laboratorio, taller, seminario)." },
  condicion_curso: { label: "Condición del curso", descripcion: "Obligatorio, electivo o de especialidad, informada por curso-horario. Es la condición del curso, no la del estudiante." },
  enrolled_total: { label: "Matriculados", descripcion: "Total de estudiantes matriculados en el curso-horario." },
  teacher: { label: "Docente", descripcion: "Nombre o código del docente a cargo del curso-horario. Se usa para coordinar la aplicación y para no seleccionar dos cursos-horario del mismo docente." },
  teacher_email: { label: "Correo del docente", descripcion: "Correo de contacto del docente, para coordinar la aplicación en su curso-horario." },
  teacher_phone: { label: "Teléfono del docente", descripcion: "Teléfono o celular del docente, para coordinar la aplicación en su curso-horario." },
  teacher_type: { label: "Tipo de docente", descripcion: "Categoría del docente (por ejemplo, contratado u ordinario), tal como la registra la institución." },
};

/**
 * Criterios propios de este estudio que se suman a los fijos del motor (tipo de
 * curso desagregado, condición del curso, niveles separados y código de
 * estudiante, que el motor escribe siempre). El primero repite, en prosa, la
 * llave de ROLES_LLAVE: si cambia una, cambia la otra (lo fija el test).
 */
export const NOTAS_SOLICITUD_DTI: string[] = [
  "Las hojas de estudiantes y de cursos-horario traen las mismas columnas de identificación del curso-horario: el código de curso-horario, si la institución lo maneja, o el código de curso, la sección y el horario. Con ellas se unen las dos hojas.",
  "Los datos del docente (nombre o código, correo, teléfono y tipo de docente) se entregan en la hoja de cursos-horario, en la fila de cada curso-horario.",
];

export type SolicitudDtiPayload = {
  variables: CalcMuestraSolicitudDtiVariable[];
  notas: string[];
};

type FilaBase = { role: string; label: string; required?: boolean; source_role?: string; description?: string };

/**
 * Arma el payload de la solicitud: primero la llave del curso-horario en cada
 * hoja que la necesita, luego una fila por ROL único con su hoja, si es
 * requerida y qué debe traer.
 */
export function solicitudDtiPayload(): SolicitudDtiPayload {
  const catalogo = new Map<string, FilaBase>(UNIVERSITY_REQUIRED_VARIABLES.map((b) => [b.role, b]));
  const fila = (base: FilaBase, hoja: string): CalcMuestraSolicitudDtiVariable => {
    const texto = REDACCION_SOLICITUD[base.role];
    return {
      rol: base.role,
      label: texto?.label ?? base.label,
      hoja,
      requerida: Boolean(base.required),
      descripcion: texto?.descripcion ?? base.description ?? "",
    };
  };

  const llave = new Set<string>(ROLES_LLAVE);
  const porHoja = new Map<string, CalcMuestraSolicitudDtiVariable[]>(
    Object.values(HOJAS_SOLICITUD).map((h) => [h, []]),
  );
  for (const hoja of HOJAS_CON_LLAVE) {
    for (const role of ROLES_LLAVE) {
      // `section` no tiene rol en Variables: el motor la lee por alias y es opcional.
      porHoja.get(hoja)?.push(fila(catalogo.get(role) ?? { role, label: "", required: false }, hoja));
    }
  }

  // Los contactos van justo después del docente, en el orden en que se leen.
  const contactos: FilaBase[] = CONTACTOS_DOCENTE.map((b) => ({ ...b, label: "", description: "" }));
  const bases: FilaBase[] = UNIVERSITY_REQUIRED_VARIABLES.flatMap((b) => (b.role === "teacher" ? [b, ...contactos] : [b]));
  if (!bases.some((b) => b.role === "teacher")) bases.push(...contactos);
  const seen = new Set<string>();
  for (const base of bases) {
    if (llave.has(base.role) || seen.has(base.role)) continue;
    seen.add(base.role);
    const hoja = ROLES_DOCENTE.has(base.role)
      ? HOJAS_SOLICITUD.docentes
      : HOJA_POR_ROL[base.role] ?? HOJA_POR_SOURCE_ROLE[base.source_role ?? ""] ?? HOJAS_SOLICITUD.cursosHorario;
    porHoja.get(hoja)?.push(fila(base, hoja));
  }
  return { variables: [...porHoja.values()].flat(), notas: [...NOTAS_SOLICITUD_DTI] };
}
