// Cambiar el código de una opción sin romper lo que lo cita.
//
// Si la opción "Sí" de la lista `si_no` pasa de `1` a `si`, una condición `${consent} = 1` deja de cumplirse y la
// sección que dependía de ella no aparece nunca. Al cambiar el código se reescriben, en la hoja survey:
//   - las comparaciones `${x} = 'c'`, `${x} != 'c'` y `selected(${x}, 'c')` de toda pregunta que usa esa lista
//     (condición de apertura, restricción, cálculo, obligatoria y filtro de opciones);
//   - en una cascada, la columna de la lista hija que guarda el código de la madre (`provincia` con
//     `choice_filter` = `depto = ${departamento}`: la columna `depto` de la lista de provincias).
// Solo se tocan las formas que escribe el armador de condiciones; una expresión a mano con otra forma queda igual y
// la revisa el aviso de código inexistente.

import { columnasDeLaHoja, getCell } from "../parsing/sheetUtils";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";

const COLUMNAS_CON_CODIGOS = ["relevant", "constraint", "calculation", "choice_filter", "required"] as const;
const COMPARACION = /(\$\{([A-Za-z_][\w.-]*)\}\s*(?:!=|=)\s*)(?:'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?)(?![\w.]))/g;
const SELECTED = /(selected\(\s*\$\{([A-Za-z_][\w.-]*)\}\s*,\s*)(?:'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?))(\s*\))/g;
const FILTRO_CASCADA = /([A-Za-z_][\w.-]*)\s*=\s*\$\{([A-Za-z_][\w.-]*)\}/g;
const NUMERO = /^-?\d+(?:\.\d+)?$/;

/** Preguntas de selección cuya lista es `lista` (con o sin `or_other`). */
function preguntasDeLista(survey: XlsformEditorSheet, lista: string): Set<string> {
  const salida = new Set<string>();
  for (let r = 0; r < survey.rows.length; r += 1) {
    const tipo = getCell(survey, r, "type").trim().split(/\s+/);
    if (!/^select_(one|multiple)$/.test(tipo[0] ?? "")) continue;
    if (tipo[1] !== lista) continue;
    const nombre = getCell(survey, r, "name").trim();
    if (nombre) salida.add(nombre);
  }
  return salida;
}

function mismoCodigo(citado: string, numero: boolean, viejo: string): boolean {
  if (citado === viejo) return true;
  return numero && NUMERO.test(viejo) && Number(citado) === Number(viejo);
}

/** El código nuevo escrito como estaba el viejo: sin comillas si era un número y lo sigue siendo. */
function escribir(nuevo: string, comillas: "'" | '"' | null): string {
  if (comillas == null) return NUMERO.test(nuevo) ? nuevo : `'${nuevo}'`;
  return `${comillas}${nuevo}${comillas}`;
}

/** Reescribe en una expresión las comparaciones de `variables` con `viejo`. */
export function reescribirCodigo(expresion: string, variables: ReadonlySet<string>, viejo: string, nuevo: string): string {
  const conComparacion = expresion.replace(COMPARACION, (todo, antes: string, variable: string, s?: string, d?: string, n?: string) => {
    if (!variables.has(variable)) return todo;
    const citado = s ?? d ?? n ?? "";
    if (!mismoCodigo(citado, n != null, viejo)) return todo;
    return antes + escribir(nuevo, s != null ? "'" : d != null ? '"' : null);
  });
  return conComparacion.replace(SELECTED, (todo, antes: string, variable: string, s?: string, d?: string, n?: string, cierre?: string) => {
    if (!variables.has(variable)) return todo;
    const citado = s ?? d ?? n ?? "";
    if (!mismoCodigo(citado, n != null, viejo)) return todo;
    return antes + escribir(nuevo, s != null ? "'" : d != null ? '"' : null) + (cierre ?? ")");
  });
}

function fijarCelda(hoja: XlsformEditorSheet, fila: number, col: number, valor: string) {
  const siguiente = [...hoja.rows[fila]!];
  siguiente[col] = valor;
  hoja.rows[fila] = siguiente;
}

/**
 * Cambia `viejo` por `nuevo` en lo que cita la opción de `lista`. Muta `draft` (se llama dentro del updater) y
 * devuelve cuántas celdas cambió. No hace nada si otra opción de la misma lista tiene el código viejo o el nuevo.
 */
export function renombrarCodigoEnCitas(
  draft: XlsformEditorWorkbook,
  lista: string,
  viejo: string,
  nuevo: string,
  filaDeLaOpcion: number,
): number {
  const v = viejo.trim();
  const n = nuevo.trim();
  if (!lista || !v || !n || v === n) return 0;
  const { survey, choices } = draft;
  for (let r = 0; r < choices.rows.length; r += 1) {
    if (r === filaDeLaOpcion) continue;
    if (getCell(choices, r, "list_name").trim() !== lista) continue;
    // Otra opción con el código viejo (siguen citándola) o con el nuevo (un intercambio a medias): no se reescribe.
    const codigo = getCell(choices, r, "name").trim();
    if (codigo === v || codigo === n) return 0;
  }
  const variables = preguntasDeLista(survey, lista);
  if (variables.size === 0) return 0;
  let cambiadas = 0;

  for (const col of columnasDeLaHoja(survey, COLUMNAS_CON_CODIGOS)) {
    const c = survey.columns.indexOf(col);
    if (c < 0) continue;
    for (let r = 0; r < survey.rows.length; r += 1) {
      const celda = survey.rows[r]![c] ?? "";
      if (!celda.includes("${")) continue;
      const nueva = reescribirCodigo(celda, variables, v, n);
      if (nueva !== celda) { fijarCelda(survey, r, c, nueva); cambiadas += 1; }
    }
  }

  // Cascada: las listas hijas guardan el código de la madre en la columna que nombra su filtro.
  const filtro = survey.columns.indexOf("choice_filter");
  if (filtro >= 0) {
    const hechas = new Set<string>();
    for (let r = 0; r < survey.rows.length; r += 1) {
      const expresion = survey.rows[r]![filtro] ?? "";
      const tipo = getCell(survey, r, "type").trim().split(/\s+/);
      const hija = /^select_(one|multiple)$/.test(tipo[0] ?? "") ? tipo[1] ?? "" : "";
      if (!hija) continue;
      for (const m of expresion.matchAll(FILTRO_CASCADA)) {
        const columna = m[1]!;
        if (!variables.has(m[2]!)) continue;
        const clave = `${hija}\u0000${columna}`;
        if (hechas.has(clave)) continue;
        hechas.add(clave);
        const cc = choices.columns.indexOf(columna);
        if (cc < 0) continue;
        for (let k = 0; k < choices.rows.length; k += 1) {
          if (getCell(choices, k, "list_name").trim() !== hija) continue;
          if ((choices.rows[k]![cc] ?? "").trim() !== v) continue;
          fijarCelda(choices, k, cc, n);
          cambiadas += 1;
        }
      }
    }
  }
  return cambiadas;
}

/** Aviso tras reescribir: qué cambió y dónde. */
export function avisoCodigoEnCitas(cambiadas: number, viejo: string, nuevo: string): { title: string; detail: string } {
  return {
    title: "Condiciones actualizadas",
    detail: `El código "${viejo.trim()}" pasó a "${nuevo.trim()}" en ${cambiadas} ${cambiadas === 1 ? "celda" : "celdas"} que lo citaban.`,
  };
}
