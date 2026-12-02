// Pregunta de orden con tabla de lugares (checklist-orden-tabla-lugares-2026-11-24). El editor la guarda COMPACTA: una
// sola fila `select_multiple <lista>` con las columnas `pulso_orden*`; el motor la expande al exportar. Aquí vive la
// lectura y escritura de esas columnas y los nombres de las variables que tendrá la base, sin React.
//
// "Ordenar opciones" (menú de alta y "Cambiar el tipo") ES la tabla de lugares: el `rank` nativo no deja ordenar en
// Kobo web y no se ofrece para crear (decisión de Gonzalo, 2026-11-24). Un `rank` importado se sigue leyendo.

import { buildType, parseType } from "../parsing/parseType";
import { rowToRecord, setCell } from "../parsing/sheetUtils";
import type { LogicVariable } from "../logic/builderTypes";
import type { BuilderNode, BuilderStructure, CatalogSummary, XlsformEditorSheet } from "../types";

/** Clave con que el menú de alta y "Cambiar el tipo" piden "Ordenar opciones". Nunca se escribe en `type`. */
export const BASE_ORDENAR = "rank";

export const COLUMNAS_ORDEN = {
  metodo: "pulso_orden",
  maximo: "pulso_orden_max",
  otro: "pulso_orden_otro",
  otroTexto: "pulso_orden_otro_texto",
  sola: "pulso_orden_sola",
  texto: "pulso_orden_texto",
  trato: "pulso_orden_trato",
} as const;

export type CampoOrden = Exclude<keyof typeof COLUMNAS_ORDEN, "metodo">;
export type Trato = "tu" | "usted";

export type ConfigOrdenTabla = {
  /** Cuántas se pueden marcar y ordenar (1 a 10); null = todas las ordenables. */
  maximo: number | null;
  /** Código de la opción que pide texto (`pX_otro`); "" = ninguna. */
  otro: string;
  otroTexto: string;
  /** Código de la opción que se marca sola y no entra a la tabla; "" = ninguna. */
  sola: string;
  texto: string;
  trato: Trato;
};

export const MAXIMO_LUGARES = 10;
export const SUFIJOS_PUESTO = ["1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ma", "8va", "9na", "10ma"] as const;

const TEXTO_DEFECTO: Readonly<Record<Trato, string>> = {
  tu: "Por favor, ordena las opciones que marcaste:",
  usted: "Por favor, ordene las opciones que marcó:",
};
const OTRO_TEXTO_DEFECTO: Readonly<Record<Trato, string>> = { tu: "Escribe cuál:", usted: "Escriba cuál:" };

export const textoPorDefecto = (trato: Trato) => TEXTO_DEFECTO[trato];
export const otroTextoPorDefecto = (trato: Trato) => OTRO_TEXTO_DEFECTO[trato];

/** "1.er", "2.º", "3.er", "4.º"… como se rotula un lugar. */
export function ordinal(k: number): string {
  return k === 1 || k === 3 ? `${k}.er` : `${k}.º`;
}

function leerMaximo(raw: string): number | null {
  const t = (raw ?? "").trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= MAXIMO_LUGARES ? n : null;
}

/** La configuración de la fila, o null si no es una pregunta de orden con tabla de lugares. */
export function leerConfigOrden(record: Record<string, string>): ConfigOrdenTabla | null {
  if (parseType(record.type ?? "").base !== "select_multiple") return null;
  if ((record[COLUMNAS_ORDEN.metodo] ?? "").trim().toLowerCase() !== "tabla") return null;
  const t = (c: string) => (record[c] ?? "").trim();
  return {
    maximo: leerMaximo(t(COLUMNAS_ORDEN.maximo)),
    otro: t(COLUMNAS_ORDEN.otro),
    otroTexto: t(COLUMNAS_ORDEN.otroTexto),
    sola: t(COLUMNAS_ORDEN.sola),
    texto: t(COLUMNAS_ORDEN.texto),
    trato: t(COLUMNAS_ORDEN.trato).toLowerCase() === "usted" ? "usted" : "tu",
  };
}

export function configDeFila(survey: XlsformEditorSheet, fila: number): ConfigOrdenTabla | null {
  return leerConfigOrden(rowToRecord(survey, fila));
}

/** El tipo que se pinta: una selección múltiple con tabla de lugares se ve como "Ordenar opciones". */
export function baseVisible(node: Pick<BuilderNode, "typeInfo" | "ordenTabla" | "rankingExpandido">): string {
  return node.ordenTabla || node.rankingExpandido ? BASE_ORDENAR : node.typeInfo.base;
}

// ---------------------------------------------------------------------------------------------------------------
// Lugares y nombres que genera
// ---------------------------------------------------------------------------------------------------------------

/** Las opciones que entran a la tabla, en el orden de la lista: todas menos la que se marca sola. */
export function ordenables(config: Pick<ConfigOrdenTabla, "sola">, codigos: readonly string[]): string[] {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const c of codigos.map((x) => x.trim())) {
    if (!c || c === config.sola || vistos.has(c)) continue;
    vistos.add(c);
    out.push(c);
  }
  return out;
}

/** N: el máximo declarado o, sin él, cuántas ordenables hay. Nunca más lugares que ordenables. */
export function lugares(config: Pick<ConfigOrdenTabla, "maximo">, nOrdenables: number): number {
  return Math.max(0, Math.min(config.maximo ?? nOrdenables, nOrdenables));
}

export type NombresOrden = {
  /** En el orden en que el motor escribe las filas (el grupo `pX_orden` abre y cierra). */
  filas: string[];
  /** Las que entran a la base para analizar: `pX`, `pX_otro` y los puestos. */
  analizables: string[];
  auxiliares: string[];
  /** Los puestos `pX_1ra`…`pX_<N>`. */
  puestos: string[];
  lugares: number;
  /** Hay más lugares que nombres de puesto (sin máximo y con más de 10 ordenables). */
  excede: boolean;
};

export function nombresGenerados(nombre: string, config: ConfigOrdenTabla, codigos: readonly string[]): NombresOrden {
  const ord = ordenables(config, codigos);
  const n = lugares(config, ord.length);
  const conNombre = Math.min(n, MAXIMO_LUGARES);
  const k = (pref: string) => Array.from({ length: n }, (_, i) => `${nombre}_${pref}${i + 1}`);
  const otro = config.otro ? [`${nombre}_otro`] : [];
  const puestos = SUFIJOS_PUESTO.slice(0, conNombre).map((s) => `${nombre}_${s}`);
  const filas = [
    nombre,
    ...otro,
    ...k("m"),
    `${nombre}_nota`,
    ...k("v"),
    `${nombre}_orden`,
    `${nombre}_cab`,
    ...ord.map((c) => `${nombre}_l${c}`),
    `${nombre}_orden`,
    `${nombre}_pie`,
    ...puestos,
  ];
  const analizables = [nombre, ...otro, ...puestos];
  const esAnalizable = new Set(analizables);
  const auxiliares = [...new Set(filas.filter((f) => !esAnalizable.has(f)))];
  return { filas, analizables, auxiliares, puestos, lugares: n, excede: n > MAXIMO_LUGARES };
}

/** Códigos de la lista de la pregunta, en su orden. */
function codigosDe(node: Pick<BuilderNode, "typeInfo">, catalogos: ReadonlyMap<string, Pick<CatalogSummary, "items">>): string[] {
  return (catalogos.get(node.typeInfo.listName)?.items ?? []).map((i) => i.name);
}

/**
 * Variables que la base tendrá además de las filas del editor (`pX_otro` y los puestos): otras preguntas las pueden
 * citar con `${…}`. Las auxiliares (`pX_l*`, `pX_m*`…) no se ofrecen: no son para citarse.
 */
export function variablesDeOrden(
  structure: Pick<BuilderStructure, "outline"> | null | undefined,
  catalogos: ReadonlyMap<string, Pick<CatalogSummary, "items">>,
): LogicVariable[] {
  const out: LogicVariable[] = [];
  for (const n of structure?.outline ?? []) {
    if (!n.ordenTabla || !n.name) continue;
    const g = nombresGenerados(n.name, n.ordenTabla, codigosDe(n, catalogos));
    const etiqueta = n.label || n.name;
    if (n.ordenTabla.otro) out.push({ rowIndex: n.rowIndex, name: `${n.name}_otro`, label: n.ordenTabla.otroTexto || otroTextoPorDefecto(n.ordenTabla.trato), baseType: "text" });
    g.puestos.forEach((p, i) => out.push({ rowIndex: n.rowIndex, name: p, label: `${etiqueta} (${ordinal(i + 1)} lugar)`, baseType: "select_one", listName: n.typeInfo.listName || undefined }));
  }
  return out;
}

/** Nombres que existen aunque no tengan fila en el editor: no son una referencia rota. */
export function nombresCitables(
  structure: Pick<BuilderStructure, "outline"> | null | undefined,
  catalogos: ReadonlyMap<string, Pick<CatalogSummary, "items">>,
): Set<string> {
  return new Set(variablesDeOrden(structure, catalogos).map((v) => v.name));
}

/** Variables con las del orden agregadas a continuación de su pregunta. */
export function conVariablesDeOrden(
  variables: LogicVariable[],
  structure: Pick<BuilderStructure, "outline"> | null | undefined,
  catalogos: ReadonlyMap<string, Pick<CatalogSummary, "items">>,
): LogicVariable[] {
  const extra = variablesDeOrden(structure, catalogos);
  if (!extra.length) return variables;
  const usados = new Set(variables.map((v) => v.name));
  const out: LogicVariable[] = [];
  for (const v of variables) {
    out.push(v);
    for (const e of extra) if (e.rowIndex === v.rowIndex && !usados.has(e.name)) { out.push(e); usados.add(e.name); }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------------------------------------------

/** Una celda de la configuración; vaciar una columna que no existe no la crea. */
export function escribirCampoOrden(survey: XlsformEditorSheet, fila: number, campo: CampoOrden, valor: string): void {
  const col = COLUMNAS_ORDEN[campo];
  if (!valor && !survey.columns.includes(col)) return;
  setCell(survey, fila, col, valor);
}

/** Celdas que una fila nueva de "Ordenar opciones" lleva además de las de toda pregunta. */
export const CELDAS_ALTA_ORDEN: Readonly<Record<string, string>> = { [COLUMNAS_ORDEN.metodo]: "tabla" };

/** Deja la fila como tabla de lugares de la lista dada, conservando nombre, rótulo y el resto de sus celdas. */
export function marcarOrdenTabla(survey: XlsformEditorSheet, fila: number, lista: string, maximo: number | null = null): void {
  setCell(survey, fila, "type", buildType("select_multiple", lista));
  setCell(survey, fila, COLUMNAS_ORDEN.metodo, "tabla");
  if (maximo != null && !leerMaximo(rowToRecord(survey, fila)[COLUMNAS_ORDEN.maximo] ?? "")) {
    setCell(survey, fila, COLUMNAS_ORDEN.maximo, String(maximo));
  }
}

/** Quita la configuración de orden de la fila; una columna `pulso_orden*` que queda vacía en todo el survey se borra. */
export function quitarOrdenTabla(survey: XlsformEditorSheet, fila: number): void {
  const cols = Object.values(COLUMNAS_ORDEN);
  for (const c of cols) if (survey.columns.includes(c)) setCell(survey, fila, c, "");
  for (const c of cols) {
    const i = survey.columns.indexOf(c);
    if (i < 0 || survey.rows.some((r) => (r[i] ?? "").trim())) continue;
    survey.columns.splice(i, 1);
    survey.rows = survey.rows.map((r) => r.filter((_, j) => j !== i));
  }
}

/** Nombre de lista libre para una pregunta que todavía no tiene. */
function listaNueva(survey: XlsformEditorSheet, nombre: string): string {
  const usadas = new Set(survey.rows.map((_, i) => parseType(rowToRecord(survey, i).type ?? "").listName).filter(Boolean));
  const raiz = `lista_${nombre.replace(/[^a-zA-Z0-9_]+/g, "_") || "orden"}`;
  let out = raiz;
  for (let i = 2; usadas.has(out); i += 1) out = `${raiz}_${i}`;
  return out;
}

/**
 * "Cambiar el tipo" cuando entra o sale "Ordenar opciones". Devuelve false si el cambio no la toca (lo resuelve el
 * cambio de tipo de siempre). Pasar a "Ordenar opciones" conserva la lista; salir de ella borra sus columnas.
 */
export function cambiarTipoConOrden(survey: XlsformEditorSheet, fila: number, nuevo: string): boolean {
  const record = rowToRecord(survey, fila);
  const tipo = parseType(record.type ?? "");
  const esTabla = leerConfigOrden(record) != null;
  if (nuevo === BASE_ORDENAR) {
    if (esTabla) return true;
    const lista = tipo.listName || (record.select_from_list_name ?? "").trim() || (record.list_name ?? "").trim() || listaNueva(survey, (record.name ?? "").trim());
    marcarOrdenTabla(survey, fila, lista);
    return true;
  }
  if (!esTabla) return false;
  quitarOrdenTabla(survey, fila);
  const conLista = nuevo === "select_one" || nuevo === "select_multiple";
  setCell(survey, fila, "type", buildType(nuevo, conLista ? tipo.listName : ""));
  return true;
}


/** Si el cambio de tipo entra o sale de "Ordenar opciones" (lo resuelve `cambiarTipoConOrden`). */
export function cambioTocaOrden(node: Pick<BuilderNode, "ordenTabla">, nuevo: string): boolean {
  return nuevo === BASE_ORDENAR || !!node.ordenTabla;
}
