// Una repetición que recorre otra: una vuelta por cada fila de un listado anterior (los miembros del hogar), o solo por
// las filas que cumplen algo (los mayores de 18), y en cada vuelta los datos de esa fila (su nombre). Antes solo se
// podía escribiendo las fórmulas a mano.
//
// Lo que se escribe, con un listado `miembros` y la repetición `adultos`:
//   - todas las filas: `repeat_count` = `count(${miembros})`, y la fila del listado de cada vuelta es `position(..)`;
//   - solo las que cumplen: un cálculo al final del listado, `adultos_fila` = `if(${edad} >= 18, position(..), '')`;
//     uno después del listado, `adultos_filas` = `normalize-space(join(' ', ${adultos_fila}))`, con los números de las
//     filas que cumplen ("1 3"); `repeat_count` = `count-selected(${adultos_filas})`; y al inicio de la repetición,
//     `adultos_n_fila` = `selected-at(${adultos_filas}, position(..) - 1)`, la fila del listado de cada vuelta;
//   - el dato de cada vuelta: `adultos_nombre` = `indexed-repeat(${nombre}, ${miembros}, <fila del listado>)`.

import { getCell, insertRecord, rowToRecord, setCell } from "../../parsing/sheetUtils";
import type { BuilderNode, BuilderStructure, SectionMeta, XlsformEditorWorkbook } from "../../types";

export type OperadorListado = "=" | "!=" | ">=" | "<=" | ">" | "<";

/** La condición que deben cumplir las filas del listado: una pregunta del listado comparada con un valor. */
export type FiltroListado = { pregunta: string; op: OperadorListado; valor: string };

export type LecturaListado = {
  /** Nombre de la repetición que hace de listado. */
  listado: string;
  filtro: FiltroListado | null;
  /** Cálculos que arman el filtro, si los hay. */
  calculoFila?: string;
  calculoFilas?: string;
};

const sinEspacios = (s: string) => s.replace(/\s+/g, "");
const NOMBRE = "[A-Za-z_][\\w.-]*";
const CUENTA = new RegExp(`^count\\(\\$\\{(${NOMBRE})\\}\\)$`);
const CUENTA_FILAS = new RegExp(`^count-selected\\(\\$\\{(${NOMBRE})\\}\\)$`);
const FILAS = new RegExp(`^normalize-space\\(join\\(['"]['"],\\$\\{(${NOMBRE})\\}\\)\\)$`);
// Se lee sobre el texto original: el valor de la condición puede llevar espacios ('Jefe de hogar').
const FILA = new RegExp(`^\\s*if\\(\\s*\\$\\{(${NOMBRE})\\}\\s*(>=|<=|!=|=|>|<)\\s*(.+?)\\s*,\\s*position\\(\\s*\\.\\.\\s*\\)\\s*,\\s*(?:''|"")\\s*\\)\\s*$`);
const DATO = new RegExp(`^indexed-repeat\\(\\$\\{(${NOMBRE})\\},\\$\\{(${NOMBRE})\\},(.+)\\)$`);

/** Las repeticiones del formulario por nombre. */
function repeticionPorNombre(structure: BuilderStructure | null, nombre: string): SectionMeta | undefined {
  for (const m of structure?.sections.values() ?? []) if (m.kind === "repeat" && m.name === nombre) return m;
  return undefined;
}

function calculoPorNombre(structure: BuilderStructure | null, nombre: string): BuilderNode | undefined {
  return structure?.outline.find((n) => n.name === nombre && n.typeInfo.base === "calculate");
}

/** El valor de la condición tal como se escribe: un número sin comillas; un texto entre comillas simples. */
export function valorEscrito(valor: string): string {
  const v = valor.trim();
  return /^-?\d+(\.\d+)?$/.test(v) ? v : `'${v.replace(/'/g, "")}'`;
}

function valorLeido(escrito: string): string {
  const m = escrito.match(/^['"](.*)['"]$/);
  return m ? m[1]! : escrito;
}

/**
 * Lee si la repetición recorre un listado: `count(${listado})` (todas las filas) o `count-selected(${filas})` cuando
 * `filas` y el cálculo que cita tienen la forma que escribe `escribirListado`. null si no.
 */
export function leerListado(raw: string, structure: BuilderStructure | null): LecturaListado | null {
  const s = sinEspacios(raw ?? "");
  const todas = s.match(CUENTA);
  if (todas && repeticionPorNombre(structure, todas[1]!)) return { listado: todas[1]!, filtro: null };
  const conteo = s.match(CUENTA_FILAS);
  if (!conteo) return null;
  const filas = calculoPorNombre(structure, conteo[1]!);
  const pos = filas ? sinEspacios(filas.calculation).match(FILAS) : null;
  const fila = pos ? calculoPorNombre(structure, pos[1]!) : undefined;
  const cond = fila ? fila.calculation.match(FILA) : null;
  if (!fila || !cond) return null;
  const meta = structure?.sections.get(fila.sectionId);
  if (meta?.kind !== "repeat") return null;
  return {
    listado: meta.name,
    filtro: { pregunta: cond[1]!, op: cond[2] as OperadorListado, valor: valorLeido(cond[3]!) },
    calculoFila: fila.name,
    calculoFilas: filas!.name,
  };
}

/** Listados posibles para una repetición: las repeticiones que terminan antes de que ella empiece. */
export function listadosPosibles(structure: BuilderStructure | null, filaRepeticion: number): SectionMeta[] {
  return [...(structure?.sections.values() ?? [])].filter(
    (m) => m.kind === "repeat" && m.rowIndex != null && m.endRowIndex != null && m.endRowIndex < filaRepeticion && !!m.name,
  );
}

/** Las preguntas directas de una repetición (para la condición y para traer sus datos). */
export function preguntasDelListado(structure: BuilderStructure | null, listado: string): BuilderNode[] {
  const meta = repeticionPorNombre(structure, listado);
  if (!structure || !meta) return [];
  return structure.outline.filter((n) => n.sectionId === meta.id && n.name && n.kind !== "note" && n.kind !== "section" && n.kind !== "repeat");
}

function nombresOcupados(wb: XlsformEditorWorkbook): Set<string> {
  return new Set(wb.survey.rows.map((_, i) => (rowToRecord(wb.survey, i).name ?? "").trim()).filter(Boolean));
}

function nombreLibre(base: string, ocupados: Set<string>): string {
  let n = base;
  for (let k = 2; ocupados.has(n); k += 1) n = `${base}_${k}`;
  ocupados.add(n);
  return n;
}

function filaPorNombre(wb: XlsformEditorWorkbook, nombre: string): number {
  return wb.survey.rows.findIndex((_, i) => getCell(wb.survey, i, "name").trim() === nombre);
}

/** La fila `end_repeat` de la repetición que empieza en `inicio`, contando anidadas. */
function finDeRepeticion(wb: XlsformEditorWorkbook, inicio: number): number {
  let nivel = 0;
  for (let i = inicio; i < wb.survey.rows.length; i += 1) {
    const t = getCell(wb.survey, i, "type").trim().toLowerCase().replace(/\s+/g, "_");
    if (t === "begin_repeat") nivel += 1;
    if (t === "end_repeat") { nivel -= 1; if (nivel === 0) return i; }
  }
  return -1;
}

const formulaFila = (f: FiltroListado) => `if(\${${f.pregunta}} ${f.op} ${valorEscrito(f.valor)}, position(..), '')`;
const formulaFilas = (fila: string) => `normalize-space(join(' ', \${${fila}}))`;
const formulaNumeroDeFila = (filas: string) => `selected-at(\${${filas}}, position(..) - 1)`;

/**
 * Escribe que la repetición `repeticion` (fila `filaRepeticion`) recorre `listado`, con o sin filtro. Con filtro crea o
 * pone al día los cálculos que lo arman. Los datos de cada vuelta ya creados pasan a leer la fila que corresponde.
 */
export function escribirListado(
  wb: XlsformEditorWorkbook, structure: BuilderStructure | null, filaRepeticion: number, repeticion: string,
  listado: string, filtro: FiltroListado | null,
): void {
  const previa = leerListado(getCell(wb.survey, filaRepeticion, "repeat_count"), structure);
  const ocupados = nombresOcupados(wb);
  let inicio = filaRepeticion;
  if (!filtro) {
    setCell(wb.survey, inicio, "repeat_count", `count(\${${listado}})`);
    actualizarDatos(wb, inicio, listado, "position(..)");
    return;
  }
  const inicioListado = filaPorNombre(wb, listado);
  // El cálculo de cada fila, al final del listado.
  let fila = previa?.listado === listado ? previa.calculoFila : undefined;
  if (fila && filaPorNombre(wb, fila) >= 0) setCell(wb.survey, filaPorNombre(wb, fila), "calculation", formulaFila(filtro));
  else {
    fila = nombreLibre(`${repeticion}_fila`, ocupados);
    insertRecord(wb.survey, finDeRepeticion(wb, inicioListado), { type: "calculate", name: fila, calculation: formulaFila(filtro) });
  }
  // Los números de las filas que cumplen, después del listado.
  let filas = previa?.listado === listado ? previa.calculoFilas : undefined;
  if (filas && filaPorNombre(wb, filas) >= 0) setCell(wb.survey, filaPorNombre(wb, filas), "calculation", formulaFilas(fila));
  else {
    filas = nombreLibre(`${repeticion}_filas`, ocupados);
    insertRecord(wb.survey, finDeRepeticion(wb, inicioListado) + 1, { type: "calculate", name: filas, calculation: formulaFilas(fila) });
  }
  inicio = filaPorNombre(wb, repeticion);
  setCell(wb.survey, inicio, "repeat_count", `count-selected(\${${filas}})`);
  // La fila del listado de cada vuelta, al inicio de la repetición.
  const numero = numeroDeFila(wb, inicio) ?? nombreLibre(`${repeticion}_n_fila`, ocupados);
  if (filaPorNombre(wb, numero) >= 0) setCell(wb.survey, filaPorNombre(wb, numero), "calculation", formulaNumeroDeFila(filas));
  else insertRecord(wb.survey, inicio + 1, { type: "calculate", name: numero, calculation: formulaNumeroDeFila(filas) });
  actualizarDatos(wb, inicio, listado, `\${${numero}}`);
}

/** Filas directas de la repetición que empieza en `inicio` (sin las de repeticiones anidadas). */
function filasDirectas(wb: XlsformEditorWorkbook, inicio: number): number[] {
  const out: number[] = [];
  const fin = finDeRepeticion(wb, inicio);
  let nivel = 0;
  for (let i = inicio + 1; i < fin; i += 1) {
    const t = getCell(wb.survey, i, "type").trim().toLowerCase().replace(/\s+/g, "_");
    if (t === "begin_repeat") nivel += 1;
    else if (t === "end_repeat") nivel -= 1;
    else if (nivel === 0) out.push(i);
  }
  return out;
}

/** El cálculo con la fila del listado de cada vuelta (`selected-at(${filas}, position(..) - 1)`), si la repetición lo tiene. */
function numeroDeFila(wb: XlsformEditorWorkbook, inicio: number): string | null {
  for (const i of filasDirectas(wb, inicio)) {
    if (/^selected-at\(\$\{[^}]+\},position\(\.\.\)-1\)$/.test(sinEspacios(getCell(wb.survey, i, "calculation")))
      && /_n_fila(_\d+)?$/.test(getCell(wb.survey, i, "name"))) return getCell(wb.survey, i, "name").trim();
  }
  return null;
}

/** Los datos de cada vuelta ya creados pasan a leer la fila `indice` del listado. */
function actualizarDatos(wb: XlsformEditorWorkbook, inicio: number, listado: string, indice: string): void {
  for (const i of filasDirectas(wb, inicio)) {
    const m = sinEspacios(getCell(wb.survey, i, "calculation")).match(DATO);
    if (m && m[2] === listado) setCell(wb.survey, i, "calculation", `indexed-repeat(\${${m[1]}}, \${${listado}}, ${indice})`);
  }
}

/** Un dato del listado en cada vuelta: el cálculo que lo trae y la pregunta del listado que cita. */
export type DatoDeVuelta = { name: string; pregunta: string };

/** Los datos del listado que la repetición ya trae en cada vuelta. */
export function datosDeVuelta(structure: BuilderStructure | null, filaRepeticion: number, listado: string): DatoDeVuelta[] {
  const meta = [...(structure?.sections.values() ?? [])].find((m) => m.kind === "repeat" && m.rowIndex === filaRepeticion);
  if (!structure || !meta) return [];
  return structure.outline
    .filter((n) => n.sectionId === meta.id && n.typeInfo.base === "calculate")
    .flatMap((n) => {
      const m = sinEspacios(n.calculation).match(DATO);
      return m && m[2] === listado ? [{ name: n.name, pregunta: m[1]! }] : [];
    });
}

/** Crea el cálculo que trae `pregunta` del listado en cada vuelta, como primera fila de la repetición después de los
 *  cálculos de la fila. Devuelve su nombre. */
export function crearDatoDeVuelta(wb: XlsformEditorWorkbook, filaRepeticion: number, repeticion: string, listado: string, pregunta: string): string {
  const ocupados = nombresOcupados(wb);
  const nombre = nombreLibre(`${repeticion}_${pregunta}`, ocupados);
  const numero = numeroDeFila(wb, filaRepeticion);
  const indice = numero ? `\${${numero}}` : "position(..)";
  const directas = filasDirectas(wb, filaRepeticion);
  const despues = numero ? filaPorNombre(wb, numero) + 1 : filaRepeticion + 1;
  insertRecord(wb.survey, directas.length ? despues : filaRepeticion + 1, {
    type: "calculate", name: nombre, calculation: `indexed-repeat(\${${pregunta}}, \${${listado}}, ${indice})`,
  });
  return nombre;
}

/** Nombre con que se cita un dato de cada vuelta: el texto de la pregunta del listado que trae. */
export function citasDeDatos(structure: BuilderStructure): Map<string, string> {
  const out = new Map<string, string>();
  for (const n of structure.outline) {
    if (n.typeInfo.base !== "calculate") continue;
    const m = sinEspacios(n.calculation).match(DATO);
    if (m) out.set(n.name, m[1]!);
  }
  return out;
}
