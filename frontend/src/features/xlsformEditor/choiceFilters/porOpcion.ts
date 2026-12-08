// Filtro «por opción» (C27, 2026-10-17): cada opción de la lista la habilita una pregunta distinta. Es el patrón del
// hostigamiento (Tipo 2): «¿cuál fue la más grave?» solo ofrece las formas que la persona dijo haber vivido.
//
// Forma que escribe este módulo para un filtro nuevo (directa, H3 de la práctica del hogar, 2026-12-08): la condición
// de cada opción va en la expresión y choices no cambia.
//   choice_filter = name = '1' or (name = '2' and ${trabaja} = '1') or (name = '3' and ${estudia} = '1')
// Una opción sin condición se muestra siempre (`name = '…'`); una que no se nombra no se muestra nunca. Con varias
// respuestas la condición las une con `or`; con una pregunta de selección múltiple usa `selected(${q}, 'v')`.
//
// Formas con columnas, que se siguen leyendo y, si el filtro ya las usa, escribiendo:
//   choice_filter = filter_P14=${P14} or filter_P15=${P15} or … or name = '0'
//   choices: la opción 1 lleva en filter_P14 la respuesta de P14 que la habilita; la 2, en filter_P15; …
// La vieja repetía la opción en `choices`, una fila por valor (con `allow_choice_duplicates`). La compacta deja una
// fila por opción y los valores separados por espacio:
//   choice_filter = selected(filter_P14, ${P14}) or selected(filter_P15, ${P15}) or … or name = '0'
// Las tres formas las traduce el motor de lectura del modelo (modeloFiltros.ts).
// Funciones puras: leen y devuelven un workbook nuevo.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseExpressionLectura, type Expr } from "../logic";
import { esSeleccionMultiple } from "./cascada";

export type TerminoPorOpcion = { columna: string; pregunta: string };

export type LecturaPorOpcion = {
  /** Las preguntas de las que depende, con su columna. En la forma directa la columna va vacía. */
  terminos: TerminoPorOpcion[];
  /** Códigos de las opciones que se muestran siempre (`name = '0'`). */
  siempre: string[];
  /** Forma directa: la condición de cada opción, leída de la expresión (sin columnas en choices). */
  directa?: Record<string, { pregunta: string; valores: string[] }>;
};

/** Qué habilita una opción: la pregunta y sus respuestas. Sin pregunta, la opción se muestra siempre. */
export type AsignacionOpcion = { pregunta: string; valores: string[]; /** Sin pregunta y sin mostrarse nunca. */ oculta?: boolean };

const TERMINO_COLUMNA = /^\s*\(?\s*([A-Za-z_][\w.-]*)\s*=\s*\$\{\s*([^}\s]+)\s*\}\s*\)?\s*$/;
const TERMINO_COMPACTO = /^\s*\(?\s*selected\(\s*([A-Za-z_][\w.-]*)\s*,\s*\$\{\s*([^}\s]+)\s*\}\s*\)\s*\)?\s*$/;
const TERMINO_NAME = /^\s*\(?\s*name\s*=\s*(?:'([^']*)'|"([^"]*)")\s*\)?\s*$/;

/**
 * Lee un `choice_filter` por opción. Pide al menos dos términos de columna, o uno con opciones fijas: un solo
 * `columna=${madre}` es la cascada simple, que tiene su propio editor.
 */
export function leerPorOpcion(expr: string): LecturaPorOpcion | null {
  return leerConColumnas(expr) ?? leerDirecta(expr);
}

function leerConColumnas(expr: string): LecturaPorOpcion | null {
  const texto = (expr ?? "").trim();
  if (!texto || /\band\b/.test(texto)) return null;
  const terminos: TerminoPorOpcion[] = [];
  const siempre: string[] = [];
  let compacta = false;
  for (const parte of texto.split(/\s+or\s+/)) {
    const s = TERMINO_COMPACTO.exec(parte);
    if (s && s[1] !== "name") {
      terminos.push({ columna: s[1], pregunta: s[2] });
      compacta = true;
      continue;
    }
    const c = TERMINO_COLUMNA.exec(parte);
    if (c && c[1] !== "name") {
      terminos.push({ columna: c[1], pregunta: c[2] });
      continue;
    }
    const n = TERMINO_NAME.exec(parte);
    if (n) {
      siempre.push(n[1] ?? n[2] ?? "");
      continue;
    }
    return null;
  }
  if (terminos.length === 0) return null;
  // Un solo `columna=${madre}` es la cascada; un solo `selected(columna, ${madre})` ya es la forma por opción.
  if (terminos.length === 1 && siempre.length === 0 && !compacta) return null;
  return { terminos, siempre };
}

const limpiarComillas = (t: string) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

/** `name = 'c'` (en cualquier lado del igual): el código de la opción, o null. */
function codigoDe(e: Expr | undefined): string | null {
  if (e?.kind !== "compare" || e.op !== "=") return null;
  const esName = (x: Expr) => x.kind === "call" && x.name === "@campo" && x.args[0]?.kind === "literal" && x.args[0].value === "name";
  if (esName(e.left) && e.right.kind === "literal") return String(e.right.value);
  if (esName(e.right) && e.left.kind === "literal") return String(e.left.value);
  return null;
}

/** `${q} = 'v'`, `selected(${q}, 'v')` o varias de ellas con `or` sobre la misma pregunta. */
function condicionDe(e: Expr): { pregunta: string; valores: string[] } | null {
  if (e.kind === "logical" && e.op === "or") {
    let out: { pregunta: string; valores: string[] } | null = null;
    for (const o of e.operands) {
      const c = condicionDe(o);
      if (!c || (out && out.pregunta !== c.pregunta)) return null;
      out = out ? { pregunta: out.pregunta, valores: [...out.valores, ...c.valores.filter((v) => !out!.valores.includes(v))] } : c;
    }
    return out;
  }
  if (e.kind === "compare" && e.op === "=") {
    const [r, l] = e.left.kind === "ref" ? [e.left, e.right] : [e.right, e.left];
    if (r.kind === "ref" && l.kind === "literal") return { pregunta: r.name, valores: [String(l.value)] };
    return null;
  }
  if (e.kind === "call" && e.name === "selected" && e.args.length === 2 && e.args[0]?.kind === "ref" && e.args[1]?.kind === "literal") {
    return { pregunta: e.args[0].name, valores: [String(e.args[1].value)] };
  }
  return null;
}

/** La forma directa: `name = 'a' or (name = 'b' and ${q} = '1') or …`. Pide al menos una opción con condición. */
function leerDirecta(expr: string): LecturaPorOpcion | null {
  const texto = limpiarComillas((expr ?? "").trim());
  if (!texto || !texto.includes("${")) return null;
  const ast = parseExpressionLectura(texto);
  if (!ast || ast.kind === "raw") return null;
  const partes = ast.kind === "logical" && ast.op === "or" ? ast.operands : [ast];
  const siempre: string[] = [];
  const directa: Record<string, { pregunta: string; valores: string[] }> = {};
  const preguntas: string[] = [];
  for (const p of partes) {
    const fija = codigoDe(p);
    if (fija !== null) { siempre.push(fija); continue; }
    if (p.kind !== "logical" || p.op !== "and" || p.operands.length !== 2) return null;
    const [x, y] = p.operands as [Expr, Expr];
    const codigo = codigoDe(x) ?? codigoDe(y);
    if (codigo === null || directa[codigo]) return null;
    const c = condicionDe(codigoDe(x) !== null ? y : x);
    if (!c) return null;
    directa[codigo] = c;
    if (!preguntas.includes(c.pregunta)) preguntas.push(c.pregunta);
  }
  if (!preguntas.length) return null;
  return { terminos: preguntas.map((pregunta) => ({ columna: "", pregunta })), siempre, directa };
}

function indices(choices: XlsformEditorSheet) {
  return { iL: choices.columns.indexOf("list_name"), iN: choices.columns.indexOf("name") };
}

/** Códigos de las opciones de la lista en su orden, sin repetir (la forma original repite una opción por valor). */
export function opcionesDeLista(choices: XlsformEditorSheet, lista: string): string[] {
  const { iL, iN } = indices(choices);
  if (iL < 0 || iN < 0) return [];
  const vistas: string[] = [];
  for (const r of choices.rows) {
    if ((r[iL] ?? "").trim() !== lista) continue;
    const codigo = (r[iN] ?? "").trim();
    if (!vistas.includes(codigo)) vistas.push(codigo);
  }
  return vistas;
}

/** Lo que hoy habilita cada opción, leído de las columnas del filtro (juntando las filas repetidas). */
export function asignacionesPorOpcion(choices: XlsformEditorSheet, lista: string, lectura: LecturaPorOpcion): Record<string, AsignacionOpcion> {
  if (lectura.directa) {
    const directa = lectura.directa;
    const out: Record<string, AsignacionOpcion> = {};
    for (const codigo of opcionesDeLista(choices, lista)) {
      const c = directa[codigo];
      out[codigo] = c ? { pregunta: c.pregunta, valores: [...c.valores] }
        : lectura.siempre.includes(codigo) ? { pregunta: "", valores: [] } : { pregunta: "", valores: [], oculta: true };
    }
    return out;
  }
  const { iL, iN } = indices(choices);
  const out: Record<string, AsignacionOpcion> = {};
  if (iL < 0 || iN < 0) return out;
  const cols = lectura.terminos.map((t) => ({ ...t, i: choices.columns.indexOf(t.columna) })).filter((t) => t.i >= 0);
  for (const r of choices.rows) {
    if ((r[iL] ?? "").trim() !== lista) continue;
    const codigo = (r[iN] ?? "").trim();
    const actual = out[codigo] ?? { pregunta: "", valores: [] };
    for (const t of cols) {
      // Forma compacta: «2 3 4» en una celda. Forma vieja: un valor por fila repetida.
      const vs = (r[t.i] ?? "").trim().split(/\s+/).filter(Boolean);
      if (!vs.length) continue;
      if (!actual.pregunta) actual.pregunta = t.pregunta;
      if (actual.pregunta === t.pregunta) for (const v of vs) if (!actual.valores.includes(v)) actual.valores.push(v);
      break;
    }
    out[codigo] = actual;
  }
  for (const [codigo, a] of Object.entries(out)) if (!a.pregunta && !lectura.siempre.includes(codigo)) a.oculta = true;
  return out;
}

/** Columna donde vive la pregunta: la que ya usaba el filtro para ella, o `filter_<pregunta>`. */
export function columnaPara(pregunta: string, previa: LecturaPorOpcion | null): string {
  return previa?.terminos.find((t) => t.pregunta === pregunta)?.columna ?? `filter_${pregunta}`.replace(/[^\w.-]/g, "_");
}

/** La expresión que resulta de una tabla de asignaciones, en el orden de las opciones. */
export function expresionPorOpcion(orden: readonly string[], asignaciones: Record<string, AsignacionOpcion>, previa: LecturaPorOpcion | null): string {
  const preguntas: string[] = [];
  const siempre: string[] = [];
  for (const codigo of orden) {
    const a = asignaciones[codigo];
    if (a?.pregunta && a.valores.length) {
      if (!preguntas.includes(a.pregunta)) preguntas.push(a.pregunta);
    } else if (!a?.pregunta && !a?.oculta) {
      siempre.push(codigo);
    }
  }
  const partes = [
    ...preguntas.map((q) => `selected(${columnaPara(q, previa)}, \${${q}})`),
    ...siempre.map((c) => `name = '${c}'`),
  ];
  return partes.join(" or ");
}

function conColumnas(hoja: XlsformEditorSheet, columnas: readonly string[]): XlsformEditorSheet {
  const faltan = columnas.filter((c) => !hoja.columns.includes(c));
  if (!faltan.length) return hoja;
  return { ...hoja, columns: [...hoja.columns, ...faltan], rows: hoja.rows.map((r) => [...r, ...faltan.map(() => "")]) };
}

/**
 * Escribe el filtro en la forma compacta: reemplaza las filas de la lista (en el lugar de la primera) por una fila por
 * opción, con las respuestas que la habilitan separadas por espacio en la columna de su pregunta, y pone la expresión
 * `selected(columna, ${pregunta})` en la pregunta. Las filas repetidas de la forma vieja se funden en una. Una opción
 * sin pregunta queda visible siempre (`name = '…'`); una con pregunta pero sin respuestas no se muestra nunca. No toca
 * settings: sin opciones repetidas no hace falta `allow_choice_duplicates`.
 */
export function aplicarPorOpcion(
  wb: XlsformEditorWorkbook,
  filaPregunta: number,
  lista: string,
  asignaciones: Record<string, AsignacionOpcion>,
  previa: LecturaPorOpcion | null,
): XlsformEditorWorkbook {
  // Un filtro que ya guarda sus respuestas en columnas sigue así mientras use dos preguntas o más; uno nuevo o directo
  // no toca choices. Con una sola pregunta la forma con columnas se leería como cascada y la matriz perdería la otra
  // (hallazgo del libro, F08, 2026-12-08): pasa a la forma directa y se vacían sus columnas en la lista.
  const orden = opcionesDeLista(wb.choices, lista);
  const usadas = [...new Set(orden.map((c) => asignaciones[c]?.pregunta).filter((q): q is string => Boolean(q)))];
  const conColumnasPrevias = !!previa && !previa.directa && previa.terminos.length > 0;
  if (!conColumnasPrevias || usadas.length < 2) {
    const base = conColumnasPrevias ? sinColumnasDeLista(wb, lista, previa!.terminos.map((t) => t.columna)) : wb;
    const expresion = expresionDirecta(orden, asignaciones, (q) => esSeleccionMultiple(wb.survey, q));
    return conExpresionEnFila(base, filaPregunta, expresion);
  }
  const nuevas = usadas.map((q) => columnaPara(q, previa));
  const limpiar = [...new Set([...(previa?.terminos.map((t) => t.columna) ?? []), ...nuevas])];
  const choices = conColumnas(wb.choices, nuevas);
  const { iL, iN } = indices(choices);
  const iLimpiar = limpiar.map((c) => choices.columns.indexOf(c)).filter((i) => i >= 0);

  const primeraPorCodigo = new Map<string, string[]>();
  let inicio = -1;
  choices.rows.forEach((r, k) => {
    if ((r[iL] ?? "").trim() !== lista) return;
    if (inicio < 0) inicio = k;
    const codigo = (r[iN] ?? "").trim();
    if (!primeraPorCodigo.has(codigo)) primeraPorCodigo.set(codigo, r);
  });
  const bloque: string[][] = [];
  for (const codigo of orden) {
    const base = (primeraPorCodigo.get(codigo) ?? []).map((v, j) => (iLimpiar.includes(j) ? "" : v));
    const a = asignaciones[codigo];
    if (a?.pregunta && a.valores.length) {
      const iC = choices.columns.indexOf(columnaPara(a.pregunta, previa));
      bloque.push(base.map((x, j) => (j === iC ? a.valores.join(" ") : x)));
    } else {
      bloque.push(base);
    }
  }
  const filas: string[][] = [];
  choices.rows.forEach((r, k) => {
    if (k === inicio) filas.push(...bloque);
    if ((r[iL] ?? "").trim() !== lista) filas.push(r);
  });

  const survey = conColumnas(wb.survey, ["choice_filter"]);
  const iF = survey.columns.indexOf("choice_filter");
  const expresion = expresionPorOpcion(orden, asignaciones, previa);
  const filasSurvey = survey.rows.map((r, i) => (i === filaPregunta ? r.map((v, j) => (j === iF ? expresion : v)) : r));
  return {
    ...wb,
    choices: { ...choices, rows: filas },
    survey: { ...survey, rows: filasSurvey },
  };
}

/** Vacía, en las filas de la lista, las columnas que usaba la forma con columnas (las columnas quedan). */
function sinColumnasDeLista(wb: XlsformEditorWorkbook, lista: string, columnas: readonly string[]): XlsformEditorWorkbook {
  const { iL } = indices(wb.choices);
  const is = columnas.map((c) => wb.choices.columns.indexOf(c)).filter((i) => i >= 0);
  if (iL < 0 || !is.length) return wb;
  const rows = wb.choices.rows.map((r) => ((r[iL] ?? "").trim() === lista ? r.map((v, j) => (is.includes(j) ? "" : v)) : r));
  return { ...wb, choices: { ...wb.choices, rows } };
}

/** Literal XPath: entre comillas simples, o dobles si el código trae un apóstrofo ("d'agua"). XPath 1.0 no escapa. */
const literal = (v: string) => (v.includes("'") && !v.includes('"') ? `"${v}"` : `'${v.replace(/'/g, "")}'`);

/**
 * La expresión directa, en el orden de las opciones: `name = 'c'` para las que se muestran siempre y
 * `(name = 'c' and <condición>)` para las que dependen de una respuesta. Las demás no se nombran: no se muestran.
 */
export function expresionDirecta(orden: readonly string[], asignaciones: Record<string, AsignacionOpcion>, multiple: (pregunta: string) => boolean): string {
  const partes: string[] = [];
  for (const codigo of orden) {
    const a = asignaciones[codigo];
    const nombre = `name = ${literal(codigo)}`;
    if (a?.pregunta && a.valores.length) {
      const q = a.pregunta;
      const una = (v: string) => (multiple(q) ? `selected(\${${q}}, ${literal(v)})` : `\${${q}} = ${literal(v)}`);
      const cond = a.valores.length === 1 ? una(a.valores[0]!) : `(${a.valores.map(una).join(" or ")})`;
      partes.push(`(${nombre} and ${cond})`);
    } else if (!a?.pregunta && !a?.oculta) {
      partes.push(nombre);
    }
  }
  return partes.length ? partes.join(" or ") : "name = ''";
}

function conExpresionEnFila(wb: XlsformEditorWorkbook, fila: number, expresion: string): XlsformEditorWorkbook {
  const survey = conColumnas(wb.survey, ["choice_filter"]);
  const iF = survey.columns.indexOf("choice_filter");
  const rows = survey.rows.map((r, i) => {
    if (i !== fila) return r;
    const base = r.length < survey.columns.length ? [...r, ...Array<string>(survey.columns.length - r.length).fill("")] : [...r];
    base[iF] = expresion;
    return base;
  });
  return { ...wb, survey: { ...survey, rows } };
}
