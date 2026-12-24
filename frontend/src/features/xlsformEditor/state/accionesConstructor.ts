// =============================================================================
// state/accionesConstructor.ts — acciones puras del Constructor sobre el borrador del workbook
// =============================================================================
// Rediseño del Constructor (2026-10-17). Cada acción recibe el borrador (copia editable que arma
// `updateWorkbook`) y la estructura derivada ANTES del cambio, muta el borrador y devuelve lo que la página
// necesita para dejar la selección donde corresponde. Sin React: se prueban con Vitest.
// =============================================================================

import { getSiblingRows } from "../parsing/buildIndex";
import { buildType } from "../parsing/parseType";
import { SURVEY_COLUMNS_WITH_VAR_REFS, findVarReferences, insertRecord, rowToRecord, setCell } from "../parsing/sheetUtils";
import { agregarListas, listasDeEntrada } from "../banco/modeloBanco";
import type { BuilderStructure, XlsformEditorSheet, XlsformEditorWorkbook } from "../types";
import { BASE_ORDENAR, CELDAS_ALTA_ORDEN } from "../ordenTabla/modeloOrdenTabla";
import { insertarMetadatos, metadatosDeClave } from "./metadatos";
import { esMetadato } from "../kit/tiposPregunta";
import { contarPreguntas } from "../shell/editorMetrics";
import { aplicarRegistro, aplicarUbicacionInicio } from "../ajustes/calidadCampoModel";

/**
 * Dónde cae una pieza nueva agregada con el «+» de la Estructura.
 * - `despuesDeFila`: la pieza queda inmediatamente después de esa fila; si es una sección o repetición, después de
 *   su bloque entero (su cierre incluido).
 * - `despuesDeFila: null`: la pieza queda primera dentro de `seccionFila` (o primera del formulario si también es
 *   null).
 * - `seccionFila`: la sección que la contiene (null = el formulario). Solo decide cuando `despuesDeFila` es null.
 */
export type DestinoInsercion = { despuesDeFila: number | null; seccionFila: number | null };

export type ResultadoInsercion = {
  /** Fila del survey donde quedó la pieza (la apertura, si es una sección). */
  rowIndex: number;
  name: string;
  /** Lista creada para una selección (vacía si no aplica). */
  listName: string;
};

const ES_SECCION = new Set(["begin_group", "section", "begin_repeat", "repeat"]);
const ES_REPETICION = new Set(["begin_repeat", "repeat"]);

/** Prefijo del código de una pieza nueva: un cálculo es `calculo_N`, una nota `nota_N` y el resto `pregunta_N`. */
export function prefijoCodigo(baseType: string): string {
  if (baseType === "begin_group") return "seccion";
  if (baseType === "begin_repeat") return "repeticion";
  return baseType === "calculate" ? "calculo" : baseType === "note" ? "nota" : "pregunta";
}

/** Fila donde entra una pieza "al final del formulario": antes de los datos automáticos que lo cierran (`end` y
 *  compañía), que el teléfono llena y no son parte del cuestionario (D10, capacitación 2026-12-03). */
export function indiceAlFinal(draft: XlsformEditorWorkbook): number {
  const tipo = (i: number) => (rowToRecord(draft.survey, i).type ?? "").trim().split(/\s+/)[0] ?? "";
  let i = draft.survey.rows.length;
  while (i > 0 && (esMetadato(tipo(i - 1)) || tipo(i - 1) === "")) i--;
  return i;
}

/** Índice del survey donde se inserta una pieza nueva para el destino dado. */
export function indiceInsercion(structure: BuilderStructure, destino: DestinoInsercion, totalFilas: number): number {
  const tope = (n: number) => Math.max(0, Math.min(n, totalFilas));
  if (destino.despuesDeFila != null) {
    const span = structure.spans.get(destino.despuesDeFila);
    return tope((span ? span.end : destino.despuesDeFila) + 1);
  }
  if (destino.seccionFila != null) return tope(destino.seccionFila + 1);
  return 0;
}

function nombresUsados(draft: XlsformEditorWorkbook): Set<string> {
  const out = new Set<string>();
  draft.survey.rows.forEach((_, i) => {
    const n = (rowToRecord(draft.survey, i).name ?? "").trim();
    if (n) out.add(n);
  });
  return out;
}

function listasUsadas(draft: XlsformEditorWorkbook): Set<string> {
  const out = new Set<string>();
  draft.choices.rows.forEach((_, i) => {
    const n = (rowToRecord(draft.choices, i).list_name ?? "").trim();
    if (n) out.add(n);
  });
  return out;
}

/** Número del código de una pieza nueva: cuántas hay de su clase, más uno. La primera pregunta es `pregunta_1`: inicio,
 *  fin, ocultos y cierres de sección no cuentan. Antes era el número de filas más uno y salía `pregunta_3`
 *  (capacitación, 2026-12-03). */
export function numeroSiguiente(structure: BuilderStructure | null, prefijo: string): number {
  const nodos = structure?.outline ?? [];
  const deClase = (k: string) => nodos.filter((n) => n.kind === k).length;
  const n =
    prefijo === "pregunta" ? contarPreguntas(nodos)
    : prefijo === "calculo" ? deClase("calculate")
    : prefijo === "nota" ? deClase("note")
    : prefijo === "seccion" ? deClase("section")
    : prefijo === "repeticion" ? deClase("repeat")
    : 0;
  return n + 1;
}

/** El código libre para una pieza nueva de ese tipo. */
export function codigoNuevo(draft: XlsformEditorWorkbook, structure: BuilderStructure | null, baseType: string): string {
  const prefijo = prefijoCodigo(baseType);
  return libre(prefijo, nombresUsados(draft), numeroSiguiente(structure, prefijo));
}

function libre(base: string, usados: Set<string>, desde: number): string {
  let i = desde;
  let candidato = `${base}_${i}`;
  while (usados.has(candidato)) {
    i += 1;
    candidato = `${base}_${i}`;
  }
  return candidato;
}

/** Escala numérica recién creada: de 1 a 10, de uno en uno. */
/** `base` si está libre; si no, `base_2`, `base_3`… */
export function nombreLibreDe(draft: XlsformEditorWorkbook, base: string): string {
  const usados = nombresUsados(draft);
  return usados.has(base) ? libre(base, usados, 2) : base;
}

export function listaLibre(draft: XlsformEditorWorkbook, base: string): string {
  const usadas = listasUsadas(draft);
  return usadas.has(base) ? libre(base, usadas, 2) : base;
}

export const PARAMETROS_ESCALA = "start=1 end=10 step=1";

/** Clave del menú de alta para la escala Likert; nunca se escribe en `type`. */
export const ALTA_LIKERT = "likert";

/** Una pregunta, nota o cálculo nuevo nace sin enunciado: la ficha muestra el marcador ("¿Qué se le pregunta al
 *  encuestado?") y la Estructura su código, en lugar de un texto real que había que borrar (D9, capacitación 2026-12-03). */
export const ETIQUETA_PREGUNTA_NUEVA = "";

/**
 * Inserta una pieza en el lugar exacto del «+». Para preguntas reutiliza las reglas de `addQuestion` (nombre
 * `pregunta_N` o `calculo_N`, selección con su lista nueva y vacía, sin enunciado); para una sección inserta el
 * par apertura y cierre. El nombre nunca choca con uno existente.
 */
export function insertarEn(
  draft: XlsformEditorWorkbook,
  structure: BuilderStructure,
  destino: DestinoInsercion,
  baseType: string,
  opciones: { listasExistentes?: Iterable<string> } = {},
): ResultadoInsercion {
  const indice = indiceInsercion(structure, destino, draft.survey.rows.length);
  const usados = nombresUsados(draft);
  if (ES_SECCION.has(baseType)) {
    const rep = ES_REPETICION.has(baseType);
    const prefijo = rep ? "repeticion" : "seccion";
    const name = libre(prefijo, usados, numeroSiguiente(structure, prefijo));
    insertRecord(draft.survey, indice, { type: rep ? "begin_repeat" : "begin_group", name, label: rep ? "Nueva repetición" : "Nueva sección", relevant: "" });
    insertRecord(draft.survey, indice + 1, { type: rep ? "end_repeat" : "end_group" });
    return { rowIndex: indice, name, listName: "" };
  }

  // Ubicación al abrir y registro de la entrevista: el mismo campo que crean los interruptores de Ajustes (con su
  // nombre y, el registro, con su nivel), sea cual sea la entrada (capacitación, 2026-12-03).
  if (baseType === "start-geopoint" || baseType === "audit") {
    const tipo = (i: number) => (rowToRecord(draft.survey, i).type ?? "").trim();
    const yaEstaba = draft.survey.rows.findIndex((_, i) => tipo(i) === baseType);
    if (yaEstaba < 0) {
      if (baseType === "audit") aplicarRegistro(draft, "cambios");
      else aplicarUbicacionInicio(draft, true);
    }
    const fila = draft.survey.rows.findIndex((_, i) => tipo(i) === baseType);
    return { rowIndex: fila, name: (rowToRecord(draft.survey, fila).name ?? "").trim(), listName: "" };
  }

  // Datos automáticos: van al comienzo del formulario, no en el lugar del «+» (state/metadatos.ts).
  const metadatos = metadatosDeClave(baseType);
  if (metadatos.length) {
    const r = insertarMetadatos(draft, metadatos);
    return { rowIndex: r.rowIndex, name: metadatos[0]!, listName: "" };
  }

  // Escala Likert (pedido de Gonzalo, 2026-12-08: "muy usada en ACNUR"): selección única con apariencia `likert` y
  // la escala de acuerdo del banco; si el formulario ya la tiene, la reusa.
  if (baseType === ALTA_LIKERT) {
    const r = insertarEn(draft, structure, destino, "select_one", opciones);
    const { workbook, listas } = agregarListas(draft, listasDeEntrada("acuerdo", { territorio: null, paises: null }) ?? []);
    draft.choices = workbook.choices;
    const lista = listas[0]?.nombre ?? r.listName;
    const fila = rowToRecord(draft.survey, r.rowIndex);
    setCell(draft.survey, r.rowIndex, "type", buildType("select_one", lista));
    setCell(draft.survey, r.rowIndex, "appearance", fila.appearance ? `${fila.appearance} likert` : "likert");
    return { ...r, listName: lista };
  }

  const name = libre(prefijoCodigo(baseType), usados, numeroSiguiente(structure, prefijoCodigo(baseType)));
  // "Ordenar opciones" nace como tabla de lugares: selección múltiple con `pulso_orden = tabla` (ordenTabla/).
  const orden = baseType === BASE_ORDENAR;
  const tipoFila = orden ? "select_multiple" : baseType;
  const esSeleccion = tipoFila === "select_one" || tipoFila === "select_multiple";
  let listName = "";
  if (esSeleccion) {
    const existentes = listasUsadas(draft);
    for (const l of opciones.listasExistentes ?? []) existentes.add(l);
    listName = existentes.has(`lista_${name}`) ? libre(`lista_${name}`, existentes, 2) : `lista_${name}`;
  }
  insertRecord(draft.survey, indice, {
    type: buildType(tipoFila, listName),
    name,
    label: ETIQUETA_PREGUNTA_NUEVA,
    hint: "",
    required: "",
    relevant: "",
    constraint: "",
    calculation: "",
    choice_filter: "",
    appearance: "",
    ...(orden ? CELDAS_ALTA_ORDEN : {}),
    // Una escala nace de 1 a 10; sin `parameters` la plataforma no la muestra.
    ...(baseType === "range" ? { parameters: PARAMETROS_ESCALA } : {}),
  });
  return { rowIndex: indice, name, listName };
}

// -----------------------------------------------------------------------------------------------------------------
// Acciones de la ficha (C20): duplicar, mover a otra sección, convertir en repetición
// -----------------------------------------------------------------------------------------------------------------

/** Rango [inicio, fin] de la pieza: una pregunta es una fila; una sección, su apertura hasta su cierre. */
export function rangoDe(structure: BuilderStructure, rowIndex: number): { start: number; end: number } {
  return structure.spans.get(rowIndex) ?? { start: rowIndex, end: rowIndex };
}

/**
 * Duplica la pieza justo debajo de su bloque. Cada `name` copiado recibe uno libre (`<name>_copia`, `_copia_2`…) y
 * las referencias `${x}` DENTRO de la copia que apuntaban a una pieza copiada pasan a la copia; las que apuntan
 * fuera se quedan como estaban. Devuelve la fila de la copia.
 */
export function duplicarFila(draft: XlsformEditorWorkbook, structure: BuilderStructure, rowIndex: number): { rowIndex: number; name: string } {
  const { start, end } = rangoDe(structure, rowIndex);
  const usados = nombresUsados(draft);
  const colName = draft.survey.columns.indexOf("name");
  const renombres = new Map<string, string>();
  const copia = draft.survey.rows.slice(start, end + 1).map((fila) => [...fila]);
  if (colName >= 0) {
    for (const fila of copia) {
      const viejo = (fila[colName] ?? "").trim();
      if (!viejo) continue;
      let nuevo = `${viejo}_copia`;
      if (usados.has(nuevo)) nuevo = libre(`${viejo}_copia`, usados, 2);
      usados.add(nuevo);
      renombres.set(viejo, nuevo);
      fila[colName] = nuevo;
    }
  }
  if (renombres.size) {
    for (const fila of copia) {
      fila.forEach((celda, i) => {
        if (i === colName || !celda || !celda.includes("${")) return;
        fila[i] = celda.replace(/\$\{\s*([^}\s]+)\s*\}/g, (m, n: string) => (renombres.has(n) ? `\${${renombres.get(n)}}` : m));
      });
    }
  }
  draft.survey.rows.splice(end + 1, 0, ...copia);
  const name = colName >= 0 ? (copia[0]?.[colName] ?? "") : "";
  return { rowIndex: end + 1, name };
}

export type SeccionDestino = { rowIndex: number | null; etiqueta: string; profundidad: number };

/**
 * Secciones a las que se puede mover la pieza: el formulario (rowIndex null) y cada sección o repetición que no sea
 * la que ya la contiene ni la pieza misma o una de sus descendientes.
 */
export function seccionesDestino(structure: BuilderStructure, rowIndex: number): SeccionDestino[] {
  const { start, end } = rangoDe(structure, rowIndex);
  // La fila de apertura de una sección pertenece a esa sección: la que la contiene es su madre.
  const propia = structure.sections.get(`section-${rowIndex}`);
  const actual = (propia ? propia.parentId : structure.rowToSectionId.get(rowIndex)) ?? "root";
  const out: SeccionDestino[] = [];
  if (actual !== "root") out.push({ rowIndex: null, etiqueta: "Sin sección", profundidad: 0 });
  for (const meta of structure.sections.values()) {
    if (meta.kind === "root" || meta.rowIndex == null) continue;
    if (meta.rowIndex >= start && meta.rowIndex <= end) continue;
    if (meta.id === actual) continue;
    out.push({ rowIndex: meta.rowIndex, etiqueta: (meta.label || meta.name || "Sección sin título").trim(), profundidad: Math.max(0, meta.depth) });
  }
  return out.sort((a, b) => (a.rowIndex ?? -1) - (b.rowIndex ?? -1));
}

/** Plan para llevar la pieza al final de otra sección (o del formulario, con `seccionFila` null). */
export function planMoverASeccion(
  structure: BuilderStructure,
  rowIndex: number,
  seccionFila: number | null,
  totalFilas: number,
): { fromStart: number; count: number; insertAt: number; newStart: number } | null {
  const { start, end } = rangoDe(structure, rowIndex);
  const count = end - start + 1;
  let destino: number;
  if (seccionFila == null) destino = totalFilas;
  else {
    const meta = structure.sections.get(`section-${seccionFila}`);
    if (!meta || meta.endRowIndex == null) return null;
    if (seccionFila >= start && seccionFila <= end) return null;
    destino = meta.endRowIndex;
  }
  const insertAt = destino > end ? destino - count : destino;
  if (insertAt === start) return null;
  return { fromStart: start, count, insertAt, newStart: insertAt };
}

const APERTURA = /^begin[\s_]+(group|repeat)\b/i;
const CIERRE = /^end[\s_]+(group|repeat)\b/i;

/** Convierte una sección en repetición o al revés: cambia la apertura y su cierre. */
export function alternarRepeticion(draft: XlsformEditorWorkbook, structure: BuilderStructure, rowIndex: number): "repeat" | "group" | null {
  const { end } = rangoDe(structure, rowIndex);
  const colType = draft.survey.columns.indexOf("type");
  if (colType < 0) return null;
  const abre = draft.survey.rows[rowIndex]?.[colType] ?? "";
  const m = abre.trim().match(APERTURA);
  if (!m) return null;
  const nuevo = m[1]!.toLowerCase() === "group" ? "repeat" : "group";
  const fila = [...draft.survey.rows[rowIndex]!];
  fila[colType] = `begin_${nuevo}`;
  draft.survey.rows[rowIndex] = fila;
  const cierre = draft.survey.rows[end];
  if (end !== rowIndex && cierre && CIERRE.test((cierre[colType] ?? "").trim())) {
    const filaCierre = [...cierre];
    filaCierre[colType] = `end_${nuevo}`;
    draft.survey.rows[end] = filaCierre;
  }
  return nuevo;
}

/**
 * Referencias `${x}` que quedan rotas al eliminar la pieza de `fila`: las que la citan desde OTRAS filas. En una
 * sección o repetición cuentan todos los códigos de adentro, y las citas internas se van con el bloque (E11b: la ficha
 * lo advierte en el botón «¿Eliminar?» y la página lo avisa después, sin window.confirm).
 */
export function referenciasRotasAlEliminar(survey: XlsformEditorSheet, structure: BuilderStructure | null, fila: number): number {
  const nodo = structure?.byRow.get(fila);
  if (!nodo) return 0;
  const bloque = nodo.kind === "section" || nodo.kind === "repeat";
  const fin = bloque ? structure?.sections.get(`section-${fila}`)?.endRowIndex ?? fila : fila;
  const nombres: string[] = [];
  for (let r = fila; r <= fin; r += 1) {
    const n = structure?.byRow.get(r)?.name;
    if (n) nombres.push(n);
  }
  return nombres.reduce(
    (total, name) => total + findVarReferences(survey, name, SURVEY_COLUMNS_WITH_VAR_REFS).filter((ref) => ref.rowIndex < fila || ref.rowIndex > fin).length,
    0,
  );
}

/**
 * Fila que queda abierta al eliminar la de `fila`, contada ya sin ella: la hermana siguiente, si no hay la anterior, y
 * si estaba sola, su sección. Null cuando el cuestionario queda vacío.
 */
export function filaTrasEliminar(structure: BuilderStructure | null, fila: number): number | null {
  const nodo = structure?.byRow.get(fila);
  if (!structure || !nodo) return null;
  const bloque = nodo.kind === "section" || nodo.kind === "repeat";
  const fin = bloque ? structure.sections.get(`section-${fila}`)?.endRowIndex ?? fila : fila;
  const { prevRow, nextRow } = getSiblingRows(structure, fila);
  if (nextRow != null) return nextRow - (fin - fila + 1);
  if (prevRow != null) return prevRow;
  const madre = structure.sections.get(nodo.sectionId);
  return madre && madre.kind !== "root" ? madre.rowIndex : null;
}
