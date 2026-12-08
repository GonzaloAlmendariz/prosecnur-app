// Escritura de filtros de opciones (E5, 2026-10-20). Funciones puras: reciben un workbook y devuelven otro.
// Las celdas van en choices (la columna de la cascada o la del filtro fijo) y la expresión en la columna choice_filter
// de la pregunta. El filtro por opción se escribe con porOpcion.ts.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { aplicarCascada, esSeleccionMultiple, quitarCascada } from "./cascada";
import { aplicarPorOpcion, opcionesDeLista, type AsignacionOpcion } from "./porOpcion";
import type { AnalisisFiltro, FormaCascada, LecturaCascada, LecturaFijo, TipoFiltro } from "./modeloFiltros";
import { esComparacion, esMarcadasAntes } from "./modeloFiltros";

export { quitarCascada as quitarFiltro };

/** Pone la expresión en la columna choice_filter de la fila (crea la columna si falta). */
export function conExpresion(wb: XlsformEditorWorkbook, fila: number, expresion: string): XlsformEditorWorkbook {
  const cols = wb.survey.columns.includes("choice_filter") ? wb.survey.columns : [...wb.survey.columns, "choice_filter"];
  const iF = cols.indexOf("choice_filter");
  const rows = wb.survey.rows.map((r, i) => {
    const base = r.length < cols.length ? [...r, ...Array<string>(cols.length - r.length).fill("")] : r;
    return i === fila ? base.map((v, j) => (j === iF ? expresion : v)) : base;
  });
  return { ...wb, survey: { ...wb.survey, columns: cols, rows } };
}

function conColumna(hoja: XlsformEditorSheet, columna: string): XlsformEditorSheet {
  if (hoja.columns.includes(columna)) return hoja;
  return { ...hoja, columns: [...hoja.columns, columna], rows: hoja.rows.map((r) => [...r, ""]) };
}

/** Columnas que identifican o rotulan a la opción. */
const esColumnaDeIdentidad = (columna: string) => columna === "name" || columna === "list_name" || columna.startsWith("label");

/** Cambia la celda `columna` de todas las filas de la lista cuyo código está en `nuevo` (función del valor actual). */
function editarCeldas(wb: XlsformEditorWorkbook, lista: string, columna: string, nuevo: (codigo: string, actual: string) => string | null): XlsformEditorWorkbook {
  // El código, la lista y el rótulo identifican a la opción: un filtro los lee, nunca los escribe. Un filtro de
  // "Marcadas en otra pregunta" tiene `name` por columna, y escribir ahí borraba o duplicaba códigos.
  if (esColumnaDeIdentidad(columna)) return wb;
  const choices = conColumna(wb.choices, columna);
  const iL = choices.columns.indexOf("list_name");
  const iN = choices.columns.indexOf("name");
  const iC = choices.columns.indexOf(columna);
  let cambio = choices !== wb.choices;
  const rows = choices.rows.map((r) => {
    if ((r[iL] ?? "").trim() !== lista) return r;
    const actual = (r[iC] ?? "").trim();
    const v = nuevo((r[iN] ?? "").trim(), actual);
    if (v === null || v === actual) return r;
    cambio = true;
    const f = r.length < choices.columns.length ? [...r, ...Array<string>(choices.columns.length - r.length).fill("")] : [...r];
    f[iC] = v;
    return f;
  });
  return cambio ? { ...wb, choices: { ...choices, rows } } : wb;
}

/** El número de una opción en la columna de una comparación numérica (`edad_min <= ${edad}`). */
export function fijarNumeroOpcion(wb: XlsformEditorWorkbook, lista: string, columna: string, codigo: string, valor: string): XlsformEditorWorkbook {
  return editarCeldas(wb, lista, columna, (c) => (c === codigo ? valor.trim() : null));
}

/**
 * Marca o desmarca la respuesta de la madre en una opción de la cascada. Con `igual` y `marcada` la celda guarda una
 * respuesta (marcar otra la reemplaza); con `incluye` guarda varias separadas por espacio.
 */
export function marcarCascada(wb: XlsformEditorWorkbook, lista: string, columna: string, forma: FormaCascada, codigo: string, respuesta: string): XlsformEditorWorkbook {
  return editarCeldas(wb, lista, columna, (c, actual) => {
    if (c !== codigo) return null;
    if (forma !== "incluye") return actual === respuesta ? "" : respuesta;
    const vs = actual.split(/\s+/).filter(Boolean);
    return (vs.includes(respuesta) ? vs.filter((v) => v !== respuesta) : [...vs, respuesta]).join(" ");
  });
}

/**
 * Asigna (o quita) de una vez la respuesta de la madre a varias opciones de la cascada: las que deja la búsqueda.
 * Con `igual` y `marcada` la celda guarda una sola respuesta: asignar la reemplaza y quitar solo borra la que coincide.
 */
export function asignarCascadaEnBloque(
  wb: XlsformEditorWorkbook, lista: string, columna: string, forma: FormaCascada, codigos: readonly string[], respuesta: string, asignar: boolean,
): XlsformEditorWorkbook {
  const set = new Set(codigos);
  return editarCeldas(wb, lista, columna, (c, actual) => {
    if (!set.has(c)) return null;
    if (forma !== "incluye") return asignar ? respuesta : actual === respuesta ? "" : null;
    const vs = actual.split(/\s+/).filter(Boolean);
    if (asignar) return vs.includes(respuesta) ? null : [...vs, respuesta].join(" ");
    return vs.includes(respuesta) ? vs.filter((v) => v !== respuesta).join(" ") : null;
  });
}

/**
 * Asigna cada opción de la cascada a la respuesta de la madre cuyo código es el comienzo del suyo (0401 con 04; con
 * varias, la más larga). Solo llena celdas vacías: lo asignado a mano no se toca. Devuelve también cuántas se
 * asignaron y cuáles no encontraron respuesta, para decirlo.
 */
export function asignarCascadaPorCodigo(
  wb: XlsformEditorWorkbook, lista: string, columna: string, codigosMadre: readonly string[],
): { wb: XlsformEditorWorkbook; asignadas: number; sinMadre: string[] } {
  const madres = [...new Set(codigosMadre.filter(Boolean))].sort((a, b) => b.length - a.length);
  let asignadas = 0;
  const sinMadre: string[] = [];
  const out = editarCeldas(wb, lista, columna, (c, actual) => {
    if (actual) return null;
    const m = madres.find((x) => c.length > x.length && c.startsWith(x));
    if (!m) { sinMadre.push(c); return null; }
    asignadas += 1;
    return m;
  });
  return { wb: out, asignadas, sinMadre };
}

/** La expresión de una cascada con sus opciones fijas. */
export function expresionCascada(c: LecturaCascada): string {
  const base = c.forma === "igual"
    ? `${c.columna} = \${${c.madre}}`
    : c.forma === "marcada"
      ? `selected(\${${c.madre}}, ${c.columna})`
      : `selected(${c.columna}, \${${c.madre}})`;
  return [base, ...c.siempre.map((s) => `name = '${s}'`)].join(" or ");
}

/**
 * Permite que una opción de la cascada vaya con varias respuestas de la madre (B6, 2026-12-06): `col = ${madre}` pasa a
 * `selected(col, ${madre})`. Las celdas con un código siguen valiendo; desde ahí cada celda puede listar varios
 * separados por espacio.
 */
export function permitirVariasRespuestas(wb: XlsformEditorWorkbook, fila: number, c: LecturaCascada): XlsformEditorWorkbook {
  if (c.forma !== "igual") return wb;
  return conExpresion(wb, fila, expresionCascada({ ...c, forma: "incluye" }));
}

/** Hace fija (o deja de hacer fija) una opción de la cascada: aparece siempre, responda lo que responda. */
export function alternarFijaCascada(wb: XlsformEditorWorkbook, fila: number, c: LecturaCascada, codigo: string): XlsformEditorWorkbook {
  const siempre = c.siempre.includes(codigo) ? c.siempre.filter((s) => s !== codigo) : [...c.siempre, codigo];
  return conExpresion(wb, fila, expresionCascada({ ...c, siempre }));
}

/** Corrige códigos huérfanos de una columna (solo en las filas de la lista). */
export function reemplazarCodigos(wb: XlsformEditorWorkbook, lista: string, columna: string, cambios: readonly { de: string; a: string }[]): XlsformEditorWorkbook {
  const mapa = new Map(cambios.map((c) => [c.de, c.a]));
  return editarCeldas(wb, lista, columna, (_c, actual) => mapa.get(actual) ?? null);
}

/** Cambia una columna de choices por otra en la expresión (no toca `${…}` ni texto entre comillas). */
export function renombrarColumna(expresion: string, de: string, a: string): string {
  const partes = expresion.split(/(\$\{[^}]*\}|'[^']*'|"[^"]*")/);
  const re = new RegExp(`(?<![\\w.-])${de.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w.-])`, "g");
  return partes.map((p, i) => (i % 2 === 1 ? p : p.replace(re, a))).join("");
}

/** La expresión de un filtro fijo por nombres. */
const expresionNombres = (codigos: readonly string[]) => codigos.map((c) => `name = '${c}'`).join(" or ");

/** Muestra u oculta opciones de un filtro fijo: con columna escribe las celdas; con nombres reescribe la expresión. */
export function marcarFijo(wb: XlsformEditorWorkbook, fila: number, lista: string, fijo: LecturaFijo, codigos: readonly string[], visibles: boolean): XlsformEditorWorkbook {
  if (fijo.forma === "columna") {
    const set = new Set(codigos);
    return editarCeldas(wb, lista, fijo.columna, (c, actual) => {
      if (!set.has(c)) return null;
      if (visibles) return fijo.valor;
      return actual === fijo.valor ? "" : null;
    });
  }
  const orden = opcionesDeLista(wb.choices, lista);
  const actuales = new Set(fijo.codigos);
  for (const c of codigos) if (visibles) actuales.add(c); else actuales.delete(c);
  const nuevos = orden.filter((c) => actuales.has(c));
  return conExpresion(wb, fila, nuevos.length ? expresionNombres(nuevos) : "name = ''");
}

/**
 * Formas del asistente. Además de los cuatro tipos que se analizan, dos que el editor ya leía y no dejaba crear
 * (E19 paso 5 editor-conjoint, 2026-11-06): «lo marcado antes», `selected(${q}, name)`, y «según un número», una
 * columna de la lista contra la respuesta numérica de otra pregunta (`edad_min <= ${edad}`).
 */
export type FormaIntento = TipoFiltro | "marcado" | "comparacion" | "noMarcado" | "empieza";

export type OperadorComparacion = "<=" | ">=" | "<" | ">";

/** Lo que pide cada forma al crear o cambiar un filtro. */
export type Intento =
  | { forma: "cascada"; madre: string; columna: string }
  // La condición de cada opción; la que no figura se muestra siempre (H3, 2026-12-08).
  | { forma: "opcion"; asignaciones: Record<string, AsignacionOpcion> }
  | { forma: "fijo"; columna: string; valor: string }
  | { forma: "expresion"; texto: string }
  | { forma: "marcado"; madre: string }
  | { forma: "comparacion"; columna: string; operador: OperadorComparacion; pregunta: string }
  // Excluir lo ya elegido: `not(selected(${madre}, name))` (B8, 2026-12-06).
  | { forma: "noMarcado"; madre: string }
  // Código que empieza con la respuesta: `starts-with(name, ${madre})`; 0401 va con 04 sin columna (B8, 2026-12-06).
  | { forma: "empieza"; madre: string };

const NO_MARCADO = /^not\(\s*selected\(\s*\$\{([^}]+)\}\s*,\s*name\s*\)\s*\)$/;
const EMPIEZA = /^starts-with\(\s*name\s*,\s*\$\{([^}]+)\}\s*\)$/;

/** La pregunta de `not(selected(${q}, name))`, o null. */
export const leerNoMarcado = (expresion: string): string | null => NO_MARCADO.exec(expresion.trim())?.[1] ?? null;
/** La pregunta de `starts-with(name, ${q})`, o null. */
export const leerEmpieza = (expresion: string): string | null => EMPIEZA.exec(expresion.trim())?.[1] ?? null;

/** La forma del asistente con que se muestra un filtro ya escrito. */
export function formaDe(a: Pick<AnalisisFiltro, "tipo" | "cascada" | "expresion">): FormaIntento {
  if (esMarcadasAntes(a)) return "marcado";
  if (a.tipo === "expresion" && leerNoMarcado(a.expresion ?? "")) return "noMarcado";
  if (a.tipo === "expresion" && leerEmpieza(a.expresion ?? "")) return "empieza";
  if (esComparacion(a) && leerComparacion(a.expresion)) return "comparacion";
  return a.tipo;
}

const COMPARACION = /^([A-Za-z_][\w.-]*)\s*(<=|>=|<|>)\s*\$\{([^}]+)\}$/;

/** `columna <op> ${pregunta}`; null si la expresión no tiene esa forma. */
export function leerComparacion(expresion: string): { columna: string; operador: OperadorComparacion; pregunta: string } | null {
  const m = COMPARACION.exec(expresion.trim());
  return m ? { columna: m[1]!, operador: m[2] as OperadorComparacion, pregunta: m[3]! } : null;
}

/** ¿Tiene el intento lo mínimo para escribirse? */
export function intentoCompleto(i: Intento): boolean {
  if (i.forma === "cascada") return !!i.madre && /^[A-Za-z_][\w.-]*$/.test(i.columna);
  if (i.forma === "opcion") {
    // Una opción con pregunta y sin respuesta elegida todavía no se puede escribir: quedaría oculta sin decirlo.
    const todas = Object.values(i.asignaciones);
    return todas.some((a) => !!a.pregunta && a.valores.length > 0) && !todas.some((a) => !!a.pregunta && a.valores.length === 0);
  }
  if (i.forma === "fijo") return /^[A-Za-z_][\w.-]*$/.test(i.columna) && i.columna !== "name" && !!i.valor.trim();
  if (i.forma === "marcado" || i.forma === "noMarcado" || i.forma === "empieza") return !!i.madre;
  if (i.forma === "comparacion") return /^[A-Za-z_][\w.-]*$/.test(i.columna) && i.columna !== "name" && !!i.pregunta;
  return !!i.texto.trim();
}

/**
 * Escribe un filtro nuevo (o reemplaza el que había) en la pregunta de la fila `fila`, cuya lista es `lista`.
 *  - cascada: la columna (vacía si es nueva; si ya existe conserva sus valores) y `col = ${madre}`, o
 *    `selected(${madre}, col)` si la madre es de selección múltiple;
 *  - por opción: la condición de cada opción en la expresión, sin columnas nuevas (porOpcion.ts);
 *  - fijo: la columna con todas las opciones marcadas si es nueva (nada cambia para el encuestado hasta desmarcar);
 *  - expresión: el texto tal cual.
 */
export function escribirIntento(wb: XlsformEditorWorkbook, fila: number, lista: string, i: Intento): XlsformEditorWorkbook {
  if (i.forma === "cascada") {
    const madreMultiple = esSeleccionMultiple(wb.survey, i.madre);
    return aplicarCascada(wb, fila, lista, { madre: i.madre, columna: i.columna, asignaciones: {}, madreMultiple });
  }
  if (i.forma === "opcion") return aplicarPorOpcion(wb, fila, lista, i.asignaciones, null);
  if (i.forma === "fijo") {
    const nueva = !wb.choices.columns.includes(i.columna);
    const base = nueva ? editarCeldas(wb, lista, i.columna, () => i.valor.trim()) : wb;
    return conExpresion(base, fila, `${i.columna} = '${i.valor.trim().replace(/'/g, "")}'`);
  }
  if (i.forma === "marcado") return conExpresion(wb, fila, `selected(\${${i.madre}}, name)`);
  if (i.forma === "noMarcado") return conExpresion(wb, fila, `not(selected(\${${i.madre}}, name))`);
  if (i.forma === "empieza") return conExpresion(wb, fila, `starts-with(name, \${${i.madre}})`);
  if (i.forma === "comparacion") {
    // La columna nueva se crea vacía: luego se escribe el número de cada opción en la lista.
    const choices = conColumna(wb.choices, i.columna);
    return conExpresion({ ...wb, choices }, fila, `${i.columna} ${i.operador} \${${i.pregunta}}`);
  }
  return conExpresion(wb, fila, i.texto.trim());
}
