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
  /** Solo se lee: un formulario anterior al 2026-12-03 sin columnas de texto toma los de su trato una vez. */
  trato: "pulso_orden_trato",
  msgMax: "pulso_orden_msg_max",
  msgSola: "pulso_orden_msg_sola",
  msgRepetido: "pulso_orden_msg_repetido",
  pie: "pulso_orden_pie",
  ayudaPapel: "pulso_orden_ayuda_papel",
} as const;

/** Textos que escribe el analista; el motor no redacta ninguno (decisión de Gonzalo, 2026-12-03). */
export const CAMPOS_TEXTO_ORDEN = ["texto", "otroTexto", "msgMax", "msgSola", "msgRepetido", "pie", "ayudaPapel"] as const;
export type CampoTextoOrden = (typeof CAMPOS_TEXTO_ORDEN)[number];
/** Columnas cuya presencia distingue un formulario con textos del analista de uno anterior. */
const COLUMNAS_TEXTO_NUEVAS = [COLUMNAS_ORDEN.msgMax, COLUMNAS_ORDEN.msgSola, COLUMNAS_ORDEN.msgRepetido, COLUMNAS_ORDEN.pie, COLUMNAS_ORDEN.ayudaPapel];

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
  msgMax: string;
  msgSola: string;
  msgRepetido: string;
  pie: string;
  ayudaPapel: string;
};

export const MAXIMO_LUGARES = 10;
export const SUFIJOS_PUESTO = ["1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ma", "8va", "9na", "10ma"] as const;

/** Ejemplos que la ficha muestra en gris; nunca se escriben en el XLSForm. */
export const EJEMPLOS_ORDEN: Readonly<Record<CampoTextoOrden, string>> = {
  texto: "Ej. Por favor, ordene las opciones que marcó:",
  otroTexto: "Ej. Escriba cuál:",
  msgMax: "Ej. Solo puede marcar hasta 3 opciones.",
  msgSola: "Ej. Si marca \"Ninguno\", no marque otra.",
  msgRepetido: "Ej. Ese lugar ya lo tiene otra opción. Elija uno distinto.",
  pie: "Ej. Use cada lugar una sola vez.",
  ayudaPapel: "Ej. Solo si marcó más de una opción.",
};

/** Textos de los rankings anteriores al 2026-12-03 según su trato. Solo para migrarlos y separar mensajes leídos;
 *  los mismos que `.OT_TEXTOS` de api/R/xlsform_orden_tabla.R. */
export const TEXTOS_ANTERIORES: Readonly<Record<Trato, { texto: string; otroTexto: string; hasta: (n: number) => string; sola: (rotulo: string) => string; msgRepetido: string; pie: string; ayudaPapel: string }>> = {
  tu: {
    texto: "Por favor, ordena las opciones que marcaste:",
    otroTexto: "Escribe cuál:",
    hasta: (n) => `Solo puedes marcar hasta ${n} ${n === 1 ? "opción" : "opciones"}.`,
    sola: (r) => `Si marcas "${r}", no marques ninguna otra.`,
    msgRepetido: "Ese lugar ya lo tiene otra opción. Elige uno distinto para cada una.",
    pie: "Usa cada lugar una sola vez.",
    ayudaPapel: "Solo si marcaste más de una opción.",
  },
  usted: {
    texto: "Por favor, ordene las opciones que marcó:",
    otroTexto: "Escriba cuál:",
    hasta: (n) => `Solo puede marcar hasta ${n} ${n === 1 ? "opción" : "opciones"}.`,
    sola: (r) => `Si marca "${r}", no marque ninguna otra.`,
    msgRepetido: "Ese lugar ya lo tiene otra opción. Elija uno distinto para cada una.",
    pie: "Use cada lugar una sola vez.",
    ayudaPapel: "Solo si marcó más de una opción.",
  },
};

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
    msgMax: t(COLUMNAS_ORDEN.msgMax),
    msgSola: t(COLUMNAS_ORDEN.msgSola),
    msgRepetido: t(COLUMNAS_ORDEN.msgRepetido),
    pie: t(COLUMNAS_ORDEN.pie),
    ayudaPapel: t(COLUMNAS_ORDEN.ayudaPapel),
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
    if (n.ordenTabla.otro) out.push({ rowIndex: n.rowIndex, name: `${n.name}_otro`, label: n.ordenTabla.otroTexto || `${etiqueta} (texto)`, baseType: "text" });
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
export const CELDAS_ALTA_ORDEN: Readonly<Record<string, string>> = {
  [COLUMNAS_ORDEN.metodo]: "tabla",
  // Las columnas de texto nacen vacías: el analista las escribe y su presencia dice que el formulario no es anterior.
  ...Object.fromEntries(COLUMNAS_TEXTO_NUEVAS.map((c) => [c, ""])),
};

/** Deja la fila como tabla de lugares de la lista dada, conservando nombre, rótulo y el resto de sus celdas. */
export function marcarOrdenTabla(survey: XlsformEditorSheet, fila: number, lista: string, maximo: number | null = null): void {
  setCell(survey, fila, "type", buildType("select_multiple", lista));
  setCell(survey, fila, COLUMNAS_ORDEN.metodo, "tabla");
  for (const c of COLUMNAS_TEXTO_NUEVAS) if (!survey.columns.includes(c)) setCell(survey, fila, c, "");
  if (maximo != null && !leerMaximo(rowToRecord(survey, fila)[COLUMNAS_ORDEN.maximo] ?? "")) {
    setCell(survey, fila, COLUMNAS_ORDEN.maximo, String(maximo));
  }
}

/**
 * Un formulario anterior al 2026-12-03 (rankings compactos y ninguna columna de texto) recibe UNA vez los textos de su
 * trato en columnas propias: se exporta igual que antes, la ficha los muestra y se editan a mano. Devuelve si cambió.
 */
export function migrarTextosOrden(wb: { survey: XlsformEditorSheet; choices: XlsformEditorSheet }): boolean {
  const survey = wb.survey;
  if (COLUMNAS_TEXTO_NUEVAS.some((c) => survey.columns.includes(c))) return false;
  const filas = survey.rows.map((_, i) => i).filter((i) => configDeFila(survey, i));
  if (!filas.length) return false;
  const rotulo = (lista: string, codigo: string) => {
    for (let k = 0; k < wb.choices.rows.length; k++) {
      const r = rowToRecord(wb.choices, k);
      if ((r.list_name ?? "").trim() === lista && (r.name ?? "").trim() === codigo) return (r.label ?? "").trim() || codigo;
    }
    return codigo;
  };
  for (const i of filas) {
    const record = rowToRecord(survey, i);
    const config = leerConfigOrden(record)!;
    const t = TEXTOS_ANTERIORES[config.trato];
    const lista = parseType(record.type ?? "").listName;
    const codigos = wb.choices.rows.flatMap((_, k) => {
      const r = rowToRecord(wb.choices, k);
      return (r.list_name ?? "").trim() === lista ? [(r.name ?? "").trim()] : [];
    });
    const n = lugares(config, ordenables(config, codigos).length);
    const conMax = n < ordenables(config, codigos).length;
    const valores: Record<string, string> = {
      [COLUMNAS_ORDEN.texto]: config.texto || t.texto,
      [COLUMNAS_ORDEN.otroTexto]: config.otro ? config.otroTexto || t.otroTexto : config.otroTexto,
      [COLUMNAS_ORDEN.msgMax]: conMax ? t.hasta(n) : "",
      [COLUMNAS_ORDEN.msgSola]: config.sola ? t.sola(rotulo(lista, config.sola)) : "",
      [COLUMNAS_ORDEN.msgRepetido]: t.msgRepetido,
      [COLUMNAS_ORDEN.pie]: t.pie,
      [COLUMNAS_ORDEN.ayudaPapel]: t.ayudaPapel,
      [COLUMNAS_ORDEN.trato]: "",
    };
    for (const [col, v] of Object.entries(valores)) setCell(survey, i, col, v);
  }
  return true;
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
