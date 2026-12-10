// Aulas fuera de la muestra: aulas que se agregan a mano a la campaña de aulas, sin pasar
// por la selección de Cálculo de muestra ni por la agenda de Monitoreo. Reciben enlace y QR
// como las demás, pero Monitoreo no las suma al diseño (collection_aulas_fuera_muestra.R).

import type { AulaFueraDeMuestra } from "../../../api/aulasFueraDeMuestra";
import type { CollectionPlan, CollectionUnit } from "../../../api/recopiladores";
import type { PanelDeclarado } from "../../../lib/navegacion/paneles";

/** `?panel=agregar-aulas` en Unidades › Cursos-horario. */
export const PANEL_AGREGAR_AULAS: PanelDeclarado = {
  id: "agregar-aulas",
  label: "Agregar aulas fuera de la muestra",
  clase: "dialogo",
};

export const ROL_FUERA_DE_MUESTRA = "fuera_de_muestra";

export function esFueraDeMuestra(unit: Pick<CollectionUnit, "role">): boolean {
  return String(unit.role ?? "").trim().toLowerCase() === ROL_FUERA_DE_MUESTRA;
}

export function aulasFueraDeMuestra(plan: Pick<CollectionPlan, "units"> | null | undefined): CollectionUnit[] {
  return (plan?.units ?? []).filter(esFueraDeMuestra);
}

export type CampoDeAula = keyof AulaFueraDeMuestra;

/** Las columnas de la lista, en el orden que se asume cuando la lista no trae encabezado. */
export const COLUMNAS_DE_AULA: ReadonlyArray<{ campo: CampoDeAula; rotulo: string }> = [
  { campo: "codigo", rotulo: "Código" },
  { campo: "curso", rotulo: "Curso" },
  { campo: "ciclo", rotulo: "Ciclo" },
  { campo: "facultad", rotulo: "Facultad" },
  { campo: "docente", rotulo: "Docente" },
  { campo: "horario", rotulo: "Horario" },
  { campo: "aula", rotulo: "Aula" },
];

const SINONIMOS: Readonly<Record<string, CampoDeAula>> = {
  codigo: "codigo", cod: "codigo", code: "codigo", id: "codigo", seccion: "codigo", "curso-horario": "codigo",
  "curso horario": "codigo", nrc: "codigo",
  curso: "curso", asignatura: "curso", materia: "curso", "nombre del curso": "curso", nombre: "curso",
  ciclo: "ciclo", semestre: "ciclo", nivel: "ciclo",
  facultad: "facultad",
  escuela: "escuela", carrera: "escuela", programa: "escuela",
  docente: "docente", profesor: "docente", profesora: "docente",
  horario: "horario", dia: "horario", "dia y hora": "horario",
  aula: "aula", salon: "aula", lugar: "aula", ambiente: "aula", pabellon: "aula",
  matriculados: "matriculados", alumnos: "matriculados", estudiantes: "matriculados", inscritos: "matriculados",
};

function clave(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/[_.:]+/g, " ").replace(/\s+/g, " ");
}

function separador(lineas: string[]): string {
  const muestra = lineas.slice(0, 5).join("\n");
  if (muestra.includes("\t")) return "\t";
  if (muestra.includes(";")) return ";";
  if (muestra.includes(",")) return ",";
  return "\t";
}

/**
 * Parte una fila respetando las comillas de un CSV: `ACR1,"Historia, arte",3` son tres
 * celdas, y `""` dentro de comillas es una comilla literal.
 */
export function partirFila(linea: string, sep: string): string[] {
  const celdas: string[] = [];
  let actual = "";
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (entreComillas) {
      if (c === '"' && linea[i + 1] === '"') { actual += '"'; i++; }
      else if (c === '"') entreComillas = false;
      else actual += c;
    } else if (c === '"' && actual.trim() === "") {
      entreComillas = true;
      actual = "";
    } else if (c === sep) {
      celdas.push(actual.trim());
      actual = "";
    } else {
      actual += c;
    }
  }
  celdas.push(actual.trim());
  return celdas;
}

/** Misma clave con la que Monitoreo cruza respuestas y aulas: "CH 1" y "CH1" son la misma. */
export function claveDeCodigo(codigo: string): string {
  return codigo.trim().toUpperCase().replace(/[_,]/g, ".").replace(/\s+/g, "");
}

export type ListaLeida = {
  aulas: AulaFueraDeMuestra[];
  /** Qué columna se leyó como qué campo; `null` si se ignora. */
  columnas: Array<CampoDeAula | null>;
  conEncabezado: boolean;
  /** Filas que traían un código ya visto en la misma lista. */
  repetidos: string[];
};

/**
 * Lee una lista pegada desde Excel (columnas separadas por tabulación) o un CSV.
 *
 * Con encabezado reconocible ("Código", "Curso", "Ciclo"...), cada columna va a su campo y
 * las que no se reconocen se ignoran. Sin encabezado: una sola columna es el nombre del
 * curso, y varias se leen en el orden de `COLUMNAS_DE_AULA`.
 */
export function leerListaDeAulas(texto: string): ListaLeida {
  const lineas = texto.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim().length > 0);
  if (!lineas.length) return { aulas: [], columnas: [], conEncabezado: false, repetidos: [] };
  const sep = separador(lineas);
  const filas = lineas.map((l) => partirFila(l, sep));
  const cabecera = filas[0].map((c) => SINONIMOS[clave(c)] ?? null);
  const conEncabezado = cabecera.some((c) => c !== null);
  const ancho = Math.max(...filas.map((f) => f.length));
  const columnas: Array<CampoDeAula | null> = conEncabezado
    ? cabecera
    : ancho === 1
      ? ["curso"]
      : Array.from({ length: ancho }, (_, i) => COLUMNAS_DE_AULA[i]?.campo ?? null);
  const datos = conEncabezado ? filas.slice(1) : filas;
  const vistos = new Set<string>();
  const repetidos: string[] = [];
  const aulas: AulaFueraDeMuestra[] = [];
  for (const fila of datos) {
    const aula: AulaFueraDeMuestra = {};
    columnas.forEach((campo, i) => {
      const valor = (fila[i] ?? "").trim();
      if (campo && valor && !aula[campo]) aula[campo] = valor;
    });
    if (!Object.keys(aula).length) continue;
    const codigo = claveDeCodigo(aula.codigo ?? "");
    if (codigo) {
      if (vistos.has(codigo)) { repetidos.push(aula.codigo ?? ""); continue; }
      vistos.add(codigo);
    }
    aulas.push(aula);
  }
  return { aulas, columnas, conEncabezado, repetidos };
}

/** Quita los campos vacíos de un aula escrita en el formulario. */
export function aulaLimpia(aula: AulaFueraDeMuestra): AulaFueraDeMuestra {
  const out: AulaFueraDeMuestra = {};
  for (const [k, v] of Object.entries(aula) as Array<[CampoDeAula, string | undefined]>) {
    const t = (v ?? "").trim();
    if (t) out[k] = t;
  }
  return out;
}

export function conteoDeAulas(n: number): string {
  return `${n.toLocaleString("es-PE")} ${n === 1 ? "aula" : "aulas"}`;
}

/** Lo que se le dice a quien acaba de agregar: dónde salen el enlace y el QR. */
export function avisoTrasAgregar(n: number, conAccesos: boolean): string {
  const cuantas = n === 1 ? "Se agregó 1 aula" : `Se agregaron ${n.toLocaleString("es-PE")} aulas`;
  return conAccesos
    ? `${cuantas} con su enlace. Su ficha con QR sale en Revisión y hay que volver a entregar a Monitoreo.`
    : `${cuantas}. El enlace se arma en Accesos y la ficha con QR sale en Revisión.`;
}
