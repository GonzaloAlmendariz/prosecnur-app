// Bloques listos del menú "Añadir pieza" (flujos 2026-12-07). Las tareas que más se repiten al armar una encuesta de
// hogares se hacían pieza por pieza: la cascada de departamento, provincia y distrito pedía crear una selección única,
// buscar "Banco de listas" en su ficha y elegir la entrada; el listado de personas con una sección por persona pedía
// dos repeticiones, abrir "Se repite" en cada una, elegir el listado y traer el nombre. Cada bloque lo deja hecho de
// una vez, en el lugar elegido, con nombres y textos que se pueden cambiar después.
// Funciones puras sobre el borrador del libro; la página solo las cablea (y trae el catálogo para las cascadas).

import { CASCADAS, usarEnPregunta, type DatosBanco, type IdBanco } from "../banco/modeloBanco";
import { crearDatoDeVuelta, escribirListado } from "../canvas/ficha/modeloListado";
import { columnaDeEscritura, getCell, insertRecord, rowToRecord, setCell } from "../parsing/sheetUtils";
import { parseType } from "../parsing/parseType";
import type { XlsformEditorWorkbook } from "../types";

export const PREFIJO_BLOQUE = "bloque:";

export type IdBloque = "cascada_territorio" | "cascada_lima" | "cascada_paises" | "listado_personas" | "por_persona" | "ubicar_encuesta";

export type Bloque = {
  id: IdBloque;
  nombre: string;
  detalle: string;
  /** Tipo cuyo sello lo dibuja en el menú. */
  sello: string;
  /** Palabras con que también se encuentra al buscar. */
  busca: string;
};

export const BLOQUES: readonly Bloque[] = [
  { id: "cascada_territorio", nombre: "Departamento, provincia y distrito", detalle: "Tres preguntas en cascada con los ubigeos del INEI.", sello: "select_one", busca: "ubigeo ubicación lugar cascada filtro región" },
  { id: "cascada_lima", nombre: "Provincia y distrito de Lima", detalle: "Dos preguntas en cascada, solo el departamento de Lima.", sello: "select_one", busca: "ubigeo ubicación lugar cascada filtro" },
  { id: "cascada_paises", nombre: "Región y país", detalle: "Dos preguntas en cascada con los países por región.", sello: "select_one", busca: "país nacionalidad continente cascada filtro" },
  { id: "listado_personas", nombre: "Listado de personas del hogar", detalle: "Nombre, sexo y edad de cada persona, una vuelta por persona.", sello: "begin_repeat", busca: "miembros hogar repetición roster integrantes" },
  { id: "por_persona", nombre: "Preguntas por cada persona del listado", detalle: "Una sección que se repite por cada persona, con su nombre y su edad.", sello: "begin_repeat", busca: "miembros hogar repetición roster integrantes vuelta" },
  { id: "ubicar_encuesta", nombre: "Ubicar la encuesta", detalle: "Para supervisar: con el código, el punto en el mapa y respuestas de la encuesta.", sello: "geopoint", busca: "supervisión control auditoría mapa gps código kobo vincular" },
];

export const esBloque = (clave: string) => clave.startsWith(PREFIJO_BLOQUE);
export const idDeBloque = (clave: string) => clave.slice(PREFIJO_BLOQUE.length) as IdBloque;
export const bloque = (id: IdBloque) => BLOQUES.find((b) => b.id === id)!;
export const necesitaBanco = (id: IdBloque) => id.startsWith("cascada_");

/** Pregunta madre de cada cascada: su texto y su código. */
const MADRE_CASCADA: Record<Extract<IdBloque, `cascada_${string}`>, { texto: string; nombre: string }> = {
  cascada_territorio: { texto: "Departamento", nombre: "departamento" },
  cascada_lima: { texto: "Provincia", nombre: "provincia" },
  cascada_paises: { texto: "Región", nombre: "region" },
};

function nombresUsados(wb: XlsformEditorWorkbook): Set<string> {
  return new Set(wb.survey.rows.map((_, i) => (rowToRecord(wb.survey, i).name ?? "").trim()).filter(Boolean));
}

function libre(base: string, usados: Set<string>): string {
  let n = base;
  for (let k = 2; usados.has(n); k += 1) n = `${base}_${k}`;
  usados.add(n);
  return n;
}

function listasUsadas(wb: XlsformEditorWorkbook): Set<string> {
  return new Set(wb.choices.rows.map((_, i) => (rowToRecord(wb.choices, i).list_name ?? "").trim()).filter(Boolean));
}

const etiqueta = (wb: XlsformEditorWorkbook) => columnaDeEscritura(wb.survey, "label");

export type ResultadoBloque = { rowIndex: number } | { error: string };

/**
 * Cascada del banco en la fila `indice`: inserta la pregunta madre y deja que el banco agregue las hijas con su filtro.
 * Devuelve el libro nuevo (el banco no edita en el lugar) y la fila de la última hija: lo siguiente se agrega
 * después de la cascada y no entre sus preguntas.
 */
export function insertarCascada(wb: XlsformEditorWorkbook, indice: number, id: Extract<IdBloque, `cascada_${string}`>, datos: DatosBanco): { libro: XlsformEditorWorkbook; rowIndex: number } | null {
  const madre = MADRE_CASCADA[id];
  const copia: XlsformEditorWorkbook = { ...wb, survey: { ...wb.survey, columns: [...wb.survey.columns], rows: wb.survey.rows.map((r) => [...r]) } };
  const nombre = libre(madre.nombre, nombresUsados(copia));
  insertRecord(copia.survey, indice, { type: "select_one", name: nombre, [etiqueta(copia)]: madre.texto, required: "yes" });
  const r = usarEnPregunta(copia, indice, id as IdBanco, datos);
  return r ? { libro: r.workbook, rowIndex: indice + (CASCADAS[id as IdBanco]?.hijas.length ?? 0) } : null;
}

/** Listado de personas: una repetición con nombre, sexo y edad, y el total de personas después. */
export function insertarListadoPersonas(wb: XlsformEditorWorkbook, indice: number): ResultadoBloque {
  const usados = nombresUsados(wb);
  const rep = libre("personas", usados);
  const nombre = libre("nombre", usados);
  const sexo = libre("sexo", usados);
  const edad = libre("edad", usados);
  const total = libre("n_personas", usados);
  const listas = listasUsadas(wb);
  let listaSexo = "sexo";
  if (listas.has(listaSexo)) {
    // Se reusa la que ya está si tiene las dos opciones de siempre; si no, una propia.
    const codigos = wb.choices.rows.map((_, i) => rowToRecord(wb.choices, i)).filter((r) => (r.list_name ?? "").trim() === "sexo").map((r) => (r.name ?? "").trim());
    if (!(codigos.includes("1") && codigos.includes("2") && codigos.length === 2)) {
      let k = 2;
      while (listas.has(`sexo_${k}`)) k += 1;
      listaSexo = `sexo_${k}`;
    }
  }
  if (!listas.has(listaSexo)) {
    const etq = columnaDeEscritura(wb.choices, "label");
    insertRecord(wb.choices, wb.choices.rows.length, { list_name: listaSexo, name: "1", [etq]: "Hombre" });
    insertRecord(wb.choices, wb.choices.rows.length, { list_name: listaSexo, name: "2", [etq]: "Mujer" });
  }
  const etq = etiqueta(wb);
  const filas: Record<string, string>[] = [
    { type: "begin_repeat", name: rep, [etq]: "Personas del hogar" },
    { type: "text", name: nombre, [etq]: "Nombre de la persona", required: "yes" },
    { type: `select_one ${listaSexo}`, name: sexo, [etq]: `Sexo de \${${nombre}}`, required: "yes" },
    { type: "integer", name: edad, [etq]: `¿Cuántos años cumplidos tiene \${${nombre}}?`, required: "yes", constraint: ". >= 0 and . <= 110", constraint_message: "El valor debe estar entre 0 y 110." },
    { type: "end_repeat" },
    { type: "calculate", name: total, [etq]: "Número de personas del hogar", calculation: `count(\${${rep}})` },
  ];
  filas.forEach((f, k) => insertRecord(wb.survey, indice + k, f));
  return { rowIndex: indice };
}

/** El último listado (repetición cerrada) antes de la fila `indice`, y su primera pregunta de texto (el nombre). */
export function listadoAnterior(wb: XlsformEditorWorkbook, indice: number): { listado: string; nombre: string | null; edad: string | null } | null {
  const abiertas: { name: string; inicio: number }[] = [];
  let ultimo: { name: string; inicio: number; fin: number } | null = null;
  for (let i = 0; i < Math.min(indice, wb.survey.rows.length); i += 1) {
    const tipo = getCell(wb.survey, i, "type").trim();
    if (tipo === "begin_repeat") abiertas.push({ name: getCell(wb.survey, i, "name").trim(), inicio: i });
    else if (tipo === "end_repeat") {
      const a = abiertas.pop();
      if (a?.name) ultimo = { ...a, fin: i };
    }
  }
  if (!ultimo) return null;
  // El nombre es el primer texto del listado; la edad, el primer entero cuyo código dice "edad".
  let nivel = 0;
  let nombre: string | null = null;
  let edad: string | null = null;
  for (let i = ultimo.inicio + 1; i < ultimo.fin; i += 1) {
    const tipo = getCell(wb.survey, i, "type").trim();
    const codigo = getCell(wb.survey, i, "name").trim();
    if (tipo === "begin_repeat" || tipo === "begin_group") nivel += 1;
    else if (tipo === "end_repeat" || tipo === "end_group") nivel -= 1;
    else if (nivel === 0 && !nombre && parseType(tipo).base === "text") nombre = codigo || null;
    else if (nivel === 0 && !edad && parseType(tipo).base === "integer" && /edad/i.test(codigo)) edad = codigo;
  }
  return { listado: ultimo.name, nombre, edad };
}

/**
 * Preguntas por cada persona: una repetición que da una vuelta por cada fila del último listado, trae su nombre y lo
 * cita en una nota de entrada. Si el listado tiene la edad, también la trae: así "solo para adultos" es una condición
 * de las que se arman en la ficha ("Edad de la persona es 18 o más"), sin escribir indexed-repeat. Sin listado antes, avisa en vez de crear una repetición que no sabe por quién dar vueltas.
 */
export function insertarPorPersona(wb: XlsformEditorWorkbook, indice: number): ResultadoBloque {
  const anterior = listadoAnterior(wb, indice);
  if (!anterior) return { error: "Antes de este lugar no hay un listado de personas. Agrega primero \"Listado de personas del hogar\"." };
  const usados = nombresUsados(wb);
  const rep = libre(`por_${anterior.listado}`, usados);
  const etq = etiqueta(wb);
  insertRecord(wb.survey, indice, { type: "begin_repeat", name: rep, [etq]: "Preguntas por persona" });
  insertRecord(wb.survey, indice + 1, { type: "end_repeat" });
  escribirListado(wb, null, indice, rep, anterior.listado, null);
  // La edad se crea primero: cada dato nuevo entra al inicio de la vuelta, así queda nombre, nota de entrada y edad.
  if (anterior.edad) crearDatoDeVuelta(wb, indice, rep, anterior.listado, anterior.edad);
  if (anterior.nombre) {
    const dato = crearDatoDeVuelta(wb, indice, rep, anterior.listado, anterior.nombre);
    const fila = wb.survey.rows.findIndex((_, i) => getCell(wb.survey, i, "name").trim() === dato);
    const nota = libre(`${rep}_intro`, usados);
    insertRecord(wb.survey, fila + 1, { type: "note", name: nota, [etq]: `Ahora le preguntaré por \${${dato}}.` });
  }
  setCell(wb.survey, indice, etq, "Preguntas por persona");
  return { rowIndex: indice };
}
