// Banco de listas (2026-12-03). Pedido de Gonzalo: "ya deberíamos tener cierto banco de lista de preguntas que son las
// típicas, para que por lo menos el analista no se detenga en cosas tan banales como crear listas desde cero".
//
// Lógica pura, sin React. Dos clases de listas:
//  - Respuestas y escalas, fijas aquí con los códigos de la casa: Sí=1, No=2, No sabe=98 (`VALORES_ESPECIALES`), y la
//    escala de acuerdo con los rótulos de `likert_neutro` del estándar (`api/inst/estandar/estandar_pulso.json`).
//  - Lugares, armados con los datos que trae el backend (catálogo de ubigeos del INEI y países ISO 3166-1 con nombres
//    de CLDR). El código de cada lugar es su ubigeo como texto, con el cero inicial: departamento "15", provincia
//    "1501", distrito "150101"; el de un país, su código ISO alfa-3.
//
// Una lista agregada es una lista normal: se edita, se renombra o se borra como cualquier otra. Si el formulario ya
// tiene una lista con las mismas opciones (códigos, textos y columnas de filtro), se usa esa y no se duplica; si solo
// coincide el nombre, la nueva toma uno libre (`si_no_2`).
//
// La cascada departamento, provincia y distrito usa la forma estándar de los filtros de opciones (forma "Cascada" de
// Filtros de opciones): la lista `provincia` lleva la columna `departamento` con el código del departamento de cada
// provincia, la lista `distrito` la columna `provincia`, y cada pregunta hija filtra con `columna = ${madre}`.

import { nombreDelLugar } from "../lugares/nombreDelLugar";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { FilaTerritorio, PaisDelCatalogo } from "../../../api/catalogoUbigeo";
import { nombreLibre } from "../listas/listasModel";
import { parseType } from "../parsing/parseType";

export type GrupoBanco = "respuestas" | "lugares";

export type IdBanco =
  | "si_no"
  | "si_no_ns"
  | "acuerdo"
  | "acuerdo_4"
  | "satisfaccion"
  | "frecuencia"
  | "importancia"
  | "calidad"
  | "probabilidad"
  | "pais"
  | "departamento"
  | "provincia"
  | "distrito_peru"
  | "provincia_lima"
  | "distrito_lima"
  | "cascada_territorio"
  | "cascada_lima"
  | "cascada_paises";

/** De dónde salen las opciones: fijas aquí o de un catálogo del backend. */
export type DatoBanco = "fijo" | "territorio" | "paises";

export type EntradaBanco = { id: IdBanco; grupo: GrupoBanco; titulo: string; dato: DatoBanco };

export type OpcionBanco = { codigo: string; etiqueta: string; extras?: Readonly<Record<string, string>> };

/** Una lista lista para escribir en `choices`: su nombre propuesto, las columnas de filtro y las opciones. */
export type ListaBanco = { nombre: string; columnas: readonly string[]; opciones: readonly OpcionBanco[] };

export type DatosBanco = { territorio: readonly FilaTerritorio[] | null; paises: readonly PaisDelCatalogo[] | null };

export const GRUPOS_BANCO: readonly { id: GrupoBanco; titulo: string }[] = [
  { id: "respuestas", titulo: "Respuestas y escalas" },
  { id: "lugares", titulo: "Lugares" },
];

export const ENTRADAS_BANCO: readonly EntradaBanco[] = [
  { id: "si_no", grupo: "respuestas", titulo: "Sí o no", dato: "fijo" },
  { id: "si_no_ns", grupo: "respuestas", titulo: "Sí, no o no sabe", dato: "fijo" },
  { id: "acuerdo", grupo: "respuestas", titulo: "Escala de acuerdo", dato: "fijo" },
  { id: "acuerdo_4", grupo: "respuestas", titulo: "Escala de acuerdo sin punto medio", dato: "fijo" },
  { id: "satisfaccion", grupo: "respuestas", titulo: "Escala de satisfacción", dato: "fijo" },
  { id: "frecuencia", grupo: "respuestas", titulo: "Escala de frecuencia", dato: "fijo" },
  { id: "importancia", grupo: "respuestas", titulo: "Escala de importancia", dato: "fijo" },
  { id: "calidad", grupo: "respuestas", titulo: "Escala de calidad", dato: "fijo" },
  { id: "probabilidad", grupo: "respuestas", titulo: "Escala de probabilidad", dato: "fijo" },
  { id: "cascada_territorio", grupo: "lugares", titulo: "Departamento, provincia y distrito", dato: "territorio" },
  { id: "cascada_lima", grupo: "lugares", titulo: "Provincia y distrito de Lima", dato: "territorio" },
  { id: "pais", grupo: "lugares", titulo: "Países", dato: "paises" },
  { id: "cascada_paises", grupo: "lugares", titulo: "Región y país", dato: "paises" },
  { id: "departamento", grupo: "lugares", titulo: "Departamentos del Perú", dato: "territorio" },
  { id: "provincia", grupo: "lugares", titulo: "Provincias del Perú", dato: "territorio" },
  { id: "distrito_peru", grupo: "lugares", titulo: "Distritos del Perú", dato: "territorio" },
  { id: "provincia_lima", grupo: "lugares", titulo: "Provincias de Lima", dato: "territorio" },
  { id: "distrito_lima", grupo: "lugares", titulo: "Distritos de Lima Metropolitana", dato: "territorio" },
];

export function entradaBanco(id: IdBanco): EntradaBanco {
  return ENTRADAS_BANCO.find((e) => e.id === id)!;
}

const op = (codigo: string, etiqueta: string): OpcionBanco => ({ codigo, etiqueta });

/** Listas que el banco trae escritas aquí (las demás salen de un catálogo del backend). */
type IdFija = "si_no" | "si_no_ns" | "acuerdo" | "acuerdo_4" | "satisfaccion" | "frecuencia" | "importancia" | "calidad" | "probabilidad";

/** Una escala de cinco o cuatro puntos con códigos 1..n en el orden de sus rótulos. */
const escala = (nombre: string, rotulos: readonly string[]): ListaBanco => ({
  nombre,
  columnas: [],
  opciones: rotulos.map((r, i) => op(String(i + 1), r)),
});

const FIJAS: Readonly<Record<IdFija, ListaBanco>> = {
  si_no: { nombre: "si_no", columnas: [], opciones: [op("1", "Sí"), op("2", "No")] },
  si_no_ns: { nombre: "si_no_ns", columnas: [], opciones: [op("1", "Sí"), op("2", "No"), op("98", "No sabe")] },
  acuerdo: {
    nombre: "acuerdo",
    columnas: [],
    opciones: [
      op("1", "Totalmente en desacuerdo"),
      op("2", "En desacuerdo"),
      op("3", "Ni de acuerdo ni en desacuerdo"),
      op("4", "De acuerdo"),
      op("5", "Totalmente de acuerdo"),
    ],
  },
  satisfaccion: {
    nombre: "satisfaccion",
    columnas: [],
    opciones: [
      op("1", "Muy insatisfecho"),
      op("2", "Insatisfecho"),
      op("3", "Ni satisfecho ni insatisfecho"),
      op("4", "Satisfecho"),
      op("5", "Muy satisfecho"),
    ],
  },
  // Escalas de opinión de uso frecuente en encuestas de ACNUR y estudios de opinión (hallazgo 36, 2026-12-08).
  acuerdo_4: escala("acuerdo_4", ["Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"]),
  frecuencia: escala("frecuencia", ["Nunca", "Rara vez", "A veces", "Casi siempre", "Siempre"]),
  importancia: escala("importancia", ["Nada importante", "Poco importante", "Moderadamente importante", "Importante", "Muy importante"]),
  calidad: escala("calidad", ["Muy mala", "Mala", "Regular", "Buena", "Muy buena"]),
  probabilidad: escala("probabilidad", ["Muy improbable", "Improbable", "Ni probable ni improbable", "Probable", "Muy probable"]),
};

const esFija = (id: IdBanco): id is IdFija => id in FIJAS;

/**
 * Las cascadas del banco (B7, 2026-12-06): la pregunta queda con la primera lista y debajo se agrega una pregunta por
 * cada lista siguiente, filtrada por la anterior con su columna.
 */
export const CASCADAS: Partial<Record<IdBanco, { hijas: readonly { nombre: string; texto: string; columna: string }[]; enPregunta: string; enFormulario: string }>> = {
  cascada_territorio: {
    hijas: [{ nombre: "provincia", texto: "Provincia", columna: "departamento" }, { nombre: "distrito", texto: "Distrito", columna: "provincia" }],
    enPregunta: "Esta pregunta queda como Departamento y debajo se agregan Provincia y Distrito, cada una filtrada por la anterior",
    enFormulario: "Las listas de departamentos, provincias y distritos con sus columnas de filtro",
  },
  cascada_lima: {
    hijas: [{ nombre: "distrito", texto: "Distrito", columna: "provincia" }],
    enPregunta: "Esta pregunta queda como Provincia de Lima y debajo se agrega Distrito, filtrada por la provincia",
    enFormulario: "Las provincias del departamento de Lima y sus distritos, con la columna de filtro",
  },
  cascada_paises: {
    hijas: [{ nombre: "pais", texto: "País", columna: "region" }],
    enPregunta: "Esta pregunta queda como Región y debajo se agrega País, filtrada por la región",
    enFormulario: "Las regiones de Naciones Unidas y los países con su columna de región",
  },
};

export const esCascadaBanco = (id: IdBanco) => id in CASCADAS;

/** Código de una región: su nombre sin tildes ni espacios ("Américas" queda "americas"). */
const codigoRegion = (r: string) => r.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_");

/** Departamentos (código de 2 dígitos) en orden de ubigeo. */
function departamentos(t: readonly FilaTerritorio[]): ListaBanco {
  const vistos = new Map<string, string>();
  for (const f of t) if (!vistos.has(f.ubigeo.slice(0, 2))) vistos.set(f.ubigeo.slice(0, 2), nombreDelLugar(f.departamento, f.ubigeo.slice(0, 2)));
  return { nombre: "departamento", columnas: [], opciones: [...vistos].map(([c, n]) => op(c, n)) };
}

/** Provincias (4 dígitos) con la columna `departamento` para la cascada; `dep` las limita a un departamento. */
function provincias(t: readonly FilaTerritorio[], nombre: string, dep?: string): ListaBanco {
  const vistos = new Map<string, OpcionBanco>();
  for (const f of t) {
    const c = f.ubigeo.slice(0, 4);
    if (dep && !c.startsWith(dep)) continue;
    if (!vistos.has(c)) vistos.set(c, { codigo: c, etiqueta: nombreDelLugar(f.provincia, c), extras: dep ? undefined : { departamento: c.slice(0, 2) } });
  }
  return { nombre, columnas: dep ? [] : ["departamento"], opciones: [...vistos.values()] };
}

/** "Comas (Lima, Lima)": el distrito con su provincia y su departamento. */
const conSuProvincia = (f: FilaTerritorio) =>
  `${nombreDelLugar(f.distrito, f.ubigeo)} (${nombreDelLugar(f.provincia, f.ubigeo.slice(0, 4))}, ${nombreDelLugar(f.departamento, f.ubigeo.slice(0, 2))})`;

/** Los distritos de la cascada: nombre solo y la columna `provincia`. */
function distritosCascada(t: readonly FilaTerritorio[]): ListaBanco {
  return {
    nombre: "distrito",
    columnas: ["provincia"],
    opciones: t.map((f) => ({ codigo: f.ubigeo, etiqueta: nombreDelLugar(f.distrito, f.ubigeo), extras: { provincia: f.ubigeo.slice(0, 4) } })),
  };
}

/**
 * Las listas que agrega una entrada, o `null` si su catálogo todavía no llegó. Los distritos de todo el país, sin
 * cascada, llevan su provincia y su departamento en el texto: hay 100 nombres que se repiten en lugares distintos
 * ("Comas (Lima, Lima)" y "Comas (Concepción, Junín)").
 */
export function listasDeEntrada(id: IdBanco, datos: DatosBanco): ListaBanco[] | null {
  if (esFija(id)) return [FIJAS[id]];
  if (id === "pais") {
    if (!datos.paises) return null;
    return [{ nombre: "pais", columnas: [], opciones: datos.paises.map((p) => op(p.alfa3, p.nombre)) }];
  }
  if (id === "cascada_paises") {
    if (!datos.paises) return null;
    // Antártida y Taiwán no tienen región en M49: quedan fuera de la cascada, no en una región inventada.
    const conRegion = datos.paises.filter((p) => p.region);
    const regiones = [...new Set(conRegion.map((p) => p.region!))].sort((a, b) => a.localeCompare(b, "es"));
    return [
      { nombre: "region", columnas: [], opciones: regiones.map((r) => op(codigoRegion(r), r)) },
      { nombre: "pais", columnas: ["region"], opciones: conRegion.map((p) => ({ codigo: p.alfa3, etiqueta: p.nombre, extras: { region: codigoRegion(p.region!) } })) },
    ];
  }
  const t = datos.territorio;
  if (!t) return null;
  switch (id) {
    case "departamento": return [departamentos(t)];
    case "provincia": return [provincias(t, "provincia")];
    case "distrito_peru":
      return [{ nombre: "distrito_peru", columnas: [], opciones: t.map((f) => op(f.ubigeo, conSuProvincia(f))) }];
    case "provincia_lima": return [provincias(t, "provincia_lima", "15")];
    case "distrito_lima":
      return [{ nombre: "distrito_lima", columnas: [], opciones: t.filter((f) => f.ubigeo.startsWith("1501")).map((f) => op(f.ubigeo, nombreDelLugar(f.distrito, f.ubigeo))) }];
    case "cascada_territorio": return [departamentos(t), provincias(t, "provincia"), distritosCascada(t)];
    case "cascada_lima": return [provincias(t, "provincia_lima", "15"), { ...distritosCascada(t.filter((f) => f.ubigeo.startsWith("15"))), nombre: "distrito_lima" }];
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Escritura en el formulario
// ---------------------------------------------------------------------------------------------------------------

const col = (sheet: XlsformEditorSheet, nombre: string) => sheet.columns.findIndex((c) => c.trim().toLowerCase() === nombre);
const celda = (row: readonly string[] | undefined, i: number) => (i < 0 || !row ? "" : String(row[i] ?? "").trim());

/** La columna de texto principal: `label`, si no la del español, si no la primera con idioma; `label` si no hay. */
export function columnaEtiqueta(columns: readonly string[]): string {
  const bajas = columns.map((c) => c.trim().toLowerCase());
  const i = [
    bajas.indexOf("label"),
    bajas.findIndex((c) => c.startsWith("label::") && /::(es|spanish|español)/.test(c)),
    bajas.findIndex((c) => c.startsWith("label::")),
  ].find((k) => k >= 0);
  return i === undefined ? "label" : columns[i]!;
}

function conColumnas(sheet: XlsformEditorSheet, nombres: readonly string[]): XlsformEditorSheet {
  const faltan = nombres.filter((n) => col(sheet, n.toLowerCase()) < 0 && !sheet.columns.includes(n));
  if (!faltan.length) return sheet;
  const columns = [...sheet.columns, ...faltan];
  return { ...sheet, columns, rows: sheet.rows.map((r) => [...r, ...Array<string>(columns.length - r.length).fill("")]) };
}

/** El nombre con que la hoja ya tiene la columna (sin distinguir mayúsculas), o el pedido si no la tiene. */
function columnaReal(sheet: XlsformEditorSheet, nombre: string): string {
  const i = col(sheet, nombre.toLowerCase());
  return i < 0 ? nombre : sheet.columns[i]!;
}

/** Listas citadas en `type` de survey (aunque no tengan filas): sus nombres no se pueden tomar. */
function listasCitadas(survey: XlsformEditorSheet): Set<string> {
  const iT = col(survey, "type");
  const out = new Set<string>();
  if (iT < 0) return out;
  for (const r of survey.rows) {
    const { base, listName } = parseType(celda(r, iT));
    if (/^(select_one|select_multiple|rank)$/.test(base) && listName) out.add(listName.split(/\s+/)[0]!);
  }
  return out;
}

/** Nombre de una lista de `choices` con exactamente estas opciones (códigos, textos y columnas de filtro), si existe. */
function listaIgual(choices: XlsformEditorSheet, lista: ListaBanco, etiqueta: string): string | null {
  const iL = col(choices, "list_name"), iN = col(choices, "name"), iE = choices.columns.indexOf(etiqueta);
  if (iL < 0 || iN < 0) return null;
  const iX = lista.columnas.map((c) => col(choices, c.toLowerCase()));
  if (iX.some((i) => i < 0)) return null;
  const porLista = new Map<string, string[][]>();
  for (const r of choices.rows) {
    const l = celda(r, iL);
    if (!l) continue;
    const filas = porLista.get(l) ?? [];
    filas.push(r);
    porLista.set(l, filas);
  }
  for (const [nombre, filas] of porLista) {
    if (filas.length !== lista.opciones.length) continue;
    const igual = filas.every((r, k) => {
      const o = lista.opciones[k]!;
      return celda(r, iN) === o.codigo && celda(r, iE) === o.etiqueta && lista.columnas.every((c, j) => celda(r, iX[j]!) === (o.extras?.[c] ?? ""));
    });
    if (igual) return nombre;
  }
  return null;
}

export type ListaAgregada = { propuesto: string; nombre: string; reusada: boolean };

/**
 * Escribe las listas al final de `choices`. Una lista igual a otra del formulario no se duplica: se devuelve el
 * nombre de la que ya estaba (`reusada`). El texto va en la columna de texto principal del formulario.
 */
export function agregarListas(wb: XlsformEditorWorkbook, listas: readonly ListaBanco[]): { workbook: XlsformEditorWorkbook; listas: ListaAgregada[] } {
  let choices = conColumnas(wb.choices, ["list_name", "name"]);
  const etiqueta = columnaEtiqueta(choices.columns);
  choices = conColumnas(choices, [etiqueta]);
  const ocupados = new Set<string>(listasCitadas(wb.survey));
  const iL = col(choices, "list_name");
  for (const r of choices.rows) { const l = celda(r, iL); if (l) ocupados.add(l); }
  const out: ListaAgregada[] = [];
  const filas: string[][] = [];
  for (const lista of listas) {
    const igual = listaIgual(choices, lista, etiqueta);
    if (igual) { out.push({ propuesto: lista.nombre, nombre: igual, reusada: true }); continue; }
    const nombre = nombreLibre(lista.nombre, ocupados);
    ocupados.add(nombre);
    choices = conColumnas(choices, lista.columnas);
    const iN = col(choices, "name"), iE = choices.columns.indexOf(etiqueta);
    for (const o of lista.opciones) {
      const fila = choices.columns.map(() => "");
      fila[col(choices, "list_name")] = nombre;
      fila[iN] = o.codigo;
      fila[iE] = o.etiqueta;
      for (const c of lista.columnas) fila[col(choices, c.toLowerCase())] = o.extras?.[c] ?? "";
      filas.push(fila);
    }
    out.push({ propuesto: lista.nombre, nombre, reusada: false });
  }
  // Las filas de una lista anterior pueden haberse quedado cortas si una lista posterior sumó columnas.
  const rows = [...choices.rows, ...filas].map((r) => (r.length < choices.columns.length ? [...r, ...Array<string>(choices.columns.length - r.length).fill("")] : r));
  return { workbook: { ...wb, choices: { ...choices, rows } }, listas: out };
}

const BASES_CON_LISTA = /^(select_one|select_multiple|rank)$/;

/** El `type` con otra lista, conservando la base y un `or_other` final. */
function tipoConLista(tipo: string, base: string, lista: string): string {
  const otro = /\sor_other\s*$/.test(tipo) ? " or_other" : "";
  return `${base} ${lista}${otro}`;
}

export type ResultadoEnPregunta = {
  workbook: XlsformEditorWorkbook;
  /** La lista que quedó en la pregunta. */
  lista: string;
  /** Las preguntas que se insertaron debajo (cascada), por su `name`. */
  insertadas: string[];
};

/**
 * Agrega la entrada al formulario y se la pone a la pregunta de la fila `fila`. Con la cascada, la pregunta pasa a
 * selección única de departamentos y debajo se insertan Provincia y Distrito, cada una con su filtro. `null` si la
 * fila no es una pregunta con lista o si el catálogo de la entrada todavía no llegó.
 */
export function usarEnPregunta(wb: XlsformEditorWorkbook, fila: number, id: IdBanco, datos: DatosBanco): ResultadoEnPregunta | null {
  const listas = listasDeEntrada(id, datos);
  const iT = col(wb.survey, "type");
  const row = wb.survey.rows[fila];
  if (!listas || iT < 0 || !row) return null;
  const tipo = celda(row, iT);
  const { base } = parseType(tipo);
  if (!BASES_CON_LISTA.test(base)) return null;
  const spec = CASCADAS[id];
  const cascada = !!spec;
  // Sin código, el filtro de la pregunta de abajo no tendría a quién citar.
  if (cascada && !celda(row, col(wb.survey, "name"))) return null;
  const r = agregarListas(wb, listas);
  const nombres = r.listas.map((l) => l.nombre);
  const survey = cascada ? conColumnas(r.workbook.survey, ["name", "choice_filter", columnaEtiqueta(r.workbook.survey.columns)]) : r.workbook.survey;
  const rows = survey.rows.map((x) => [...x, ...Array<string>(Math.max(0, survey.columns.length - x.length)).fill("")]);
  rows[fila]![iT] = cascada ? `select_one ${nombres[0]}` : tipoConLista(tipo, base, nombres[0]!);
  const insertadas: string[] = [];
  if (cascada) {
    const iN = col(survey, "name"), iF = col(survey, "choice_filter");
    const iE = survey.columns.indexOf(columnaEtiqueta(survey.columns));
    const usados = new Set(rows.map((x) => celda(x, iN)).filter(Boolean));
    let madre = celda(rows[fila], iN);
    const hijas = spec!.hijas.map((h, k) => ({ ...h, lista: nombres[k + 1]! }));
    const nuevas = hijas.map((h) => {
      const nombre = nombreLibre(h.nombre, usados);
      usados.add(nombre);
      const nueva = survey.columns.map(() => "");
      nueva[iT] = `select_one ${h.lista}`;
      nueva[iN] = nombre;
      nueva[iE] = h.texto;
      nueva[iF] = `${columnaReal(r.workbook.choices, h.columna)} = \${${madre}}`;
      madre = nombre;
      insertadas.push(nombre);
      return nueva;
    });
    rows.splice(fila + 1, 0, ...nuevas);
  }
  return { workbook: { ...r.workbook, survey: { ...survey, rows } }, lista: nombres[0]!, insertadas };
}
