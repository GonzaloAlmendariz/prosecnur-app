// Una vuelta por cada opción de una lista (mejora del editor, 2026-12-06). XLSForm no cuenta las opciones de una lista
// por sí solo: la repetición se cuenta con un cálculo anterior que guarda los códigos de la lista separados por
// espacio (`opciones_<lista>` = 'a b c') y `repeat_count` = `count-selected(${opciones_<lista>})`. Dentro de la
// repetición, el código de cada vuelta es el de siempre (`selected-at(..., position(..) - 1)`) y el texto se escribe
// con los textos copiados de la lista (`if(${codigo}='a', 'Texto A', ...)`), porque `jr:choice-name` necesita una
// pregunta de opción y aquí no la hay. Los códigos y los textos son una copia: si la lista cambia, la ficha lo avisa
// y ofrece volver a copiarlos.

import { getCell, insertRecord, rowToRecord, setCell } from "../../parsing/sheetUtils";
import type { BuilderStructure, CatalogSummary, ChoiceItem, XlsformEditorWorkbook } from "../../types";
import { calculosDeVuelta, formulaCodigoDeVuelta, leerCuenta } from "./modeloRepeticion";

export const PREFIJO_OPCIONES = "opciones_";

/** Los códigos de la lista como texto XPath: 'a b c'. Un código de opción no lleva espacios ni comillas. */
export const formulaOpcionesDeLista = (items: readonly Pick<ChoiceItem, "name">[]) =>
  `'${items.map((i) => i.name.trim()).filter(Boolean).join(" ")}'`;

/** Un texto como literal XPath 1.0, que no tiene escape: si trae comilla simple va entre dobles; si trae las dos, la
 *  simple se cambia por el apóstrofo tipográfico. */
export function literalXpath(texto: string): string {
  const t = texto.replace(/\s+/g, " ").trim();
  if (!t.includes("'")) return `'${t}'`;
  if (!t.includes('"')) return `"${t}"`;
  return `'${t.replace(/'/g, "’")}'`;
}

/** El texto de la opción de cada vuelta, con los textos copiados de la lista. */
export function formulaTextoPorLista(codigo: string, items: readonly Pick<ChoiceItem, "name" | "label">[]): string {
  const validos = items.filter((i) => i.name.trim());
  return validos.reduceRight(
    (resto, i) => `if(\${${codigo}} = '${i.name.trim()}', ${literalXpath(i.label || i.name)}, ${resto})`,
    "''",
  );
}

const sinEspacios = (s: string) => s.replace(/\s+/g, "");
const LITERAL = /^\s*(['"])([^'"]*)\1\s*$/;

export type VueltaPorLista = {
  /** Cálculo anterior a la repetición con los códigos copiados. */
  calculo: { name: string; rowIndex: number; codigos: string[] };
  /** Lista de la que se copiaron, si sigue existiendo. */
  lista: CatalogSummary | null;
  /** Los códigos copiados ya no son los de la lista (se agregó, quitó o reordenó una opción). */
  codigosDesactualizados: boolean;
  /** El texto de cada vuelta existe y ya no calza con los textos de la lista. */
  textosDesactualizados: boolean;
};

/** El nombre de la lista que se lee en `opciones_<lista>` o `opciones_<lista>_2`. */
function listaDelNombre(nombre: string, catalogs: readonly CatalogSummary[]): CatalogSummary | null {
  if (!nombre.startsWith(PREFIJO_OPCIONES)) return null;
  const resto = nombre.slice(PREFIJO_OPCIONES.length);
  return catalogs.find((c) => c.listName === resto) ?? catalogs.find((c) => resto.replace(/_\d+$/, "") === c.listName) ?? null;
}

/**
 * ¿La repetición se cuenta por las opciones de una lista? Lo es cuando `repeat_count` cuenta las marcadas de un cálculo
 * anterior cuyo valor es un texto fijo con códigos (`opciones_<lista>`). Si no, null.
 */
export function leerVueltaPorLista(
  raw: string,
  structure: BuilderStructure | null,
  filaRepeticion: number,
  catalogs: readonly CatalogSummary[],
): VueltaPorLista | null {
  const cuenta = leerCuenta(raw);
  if (cuenta.modo !== "pregunta" || !cuenta.conteo || !structure) return null;
  const nodo = structure.outline.find((n) => n.name === cuenta.pregunta && n.rowIndex < filaRepeticion && n.typeInfo.base === "calculate");
  const literal = nodo?.calculation.match(LITERAL);
  if (!nodo || !literal || !nodo.name.startsWith(PREFIJO_OPCIONES)) return null;
  const codigos = literal[2]!.split(/\s+/).filter(Boolean);
  const lista = listaDelNombre(nodo.name, catalogs);
  const actuales = lista ? lista.items.map((i) => i.name.trim()).filter(Boolean) : [];
  const vuelta = calculosDeVuelta(structure, filaRepeticion);
  const textoNodo = vuelta.texto && vuelta.codigo ? structure.outline.find((n) => n.rowIndex === vuelta.texto!.rowIndex) : undefined;
  return {
    calculo: { name: nodo.name, rowIndex: nodo.rowIndex, codigos },
    lista,
    codigosDesactualizados: !!lista && codigos.join(" ") !== actuales.join(" "),
    textosDesactualizados:
      !!lista && !!textoNodo && !!vuelta.codigo && sinEspacios(textoNodo.calculation) !== sinEspacios(formulaTextoPorLista(vuelta.codigo.name, lista.items)),
  };
}

function nombreLibre(base: string, ocupados: ReadonlySet<string>): string {
  if (!ocupados.has(base)) return base;
  let k = 2;
  while (ocupados.has(`${base}_${k}`)) k += 1;
  return `${base}_${k}`;
}

function filaPorNombre(draft: XlsformEditorWorkbook, nombre: string): number {
  return draft.survey.rows.findIndex((_, i) => (getCell(draft.survey, i, "name") ?? "").trim() === nombre);
}

/** Fila del `end_repeat` que cierra la repetición que abre en `filaRepeticion`. */
function finDeRepeticion(draft: XlsformEditorWorkbook, filaRepeticion: number): number {
  let nivel = 0;
  for (let i = filaRepeticion; i < draft.survey.rows.length; i += 1) {
    const t = (getCell(draft.survey, i, "type") ?? "").trim().toLowerCase().replace(/\s+/g, "_");
    if (t === "begin_repeat") nivel += 1;
    else if (t === "end_repeat") { nivel -= 1; if (nivel === 0) return i; }
  }
  return draft.survey.rows.length;
}

/**
 * Hace que la repetición dé una vuelta por cada opción de `lista`: crea (o pone al día) `opciones_<lista>` antes de la
 * repetición, escribe `repeat_count` y crea (o pone al día) el código y el texto de cada vuelta como primeras filas de
 * la repetición. Devuelve la fila en que quedó la repetición y los nombres de los tres cálculos.
 */
export function escribirVueltaPorLista(
  draft: XlsformEditorWorkbook,
  filaRepeticion: number,
  repeticion: string,
  lista: CatalogSummary,
): { filaRepeticion: number; opciones: string; codigo: string; texto: string } {
  const survey = draft.survey;
  const ocupados = new Set(survey.rows.map((_, i) => (rowToRecord(survey, i).name ?? "").trim()).filter(Boolean));
  let fila = filaRepeticion;

  // 1. Los códigos de la lista, antes de la repetición. Se reusa el cálculo que ya cuenta la repetición si es de esta
  //    lista; si no, uno nuevo.
  const cuenta = leerCuenta(getCell(survey, fila, "repeat_count") ?? "");
  const previo = cuenta.modo === "pregunta" && cuenta.conteo ? filaPorNombre(draft, cuenta.pregunta) : -1;
  const previoNombre = previo >= 0 && previo < fila ? (getCell(survey, previo, "name") ?? "").trim() : "";
  const reusable = previoNombre.startsWith(PREFIJO_OPCIONES) && listaDelNombre(previoNombre, [lista]) !== null;
  let opciones: string;
  if (reusable) {
    opciones = previoNombre;
    setCell(survey, previo, "calculation", formulaOpcionesDeLista(lista.items));
  } else {
    opciones = nombreLibre(`${PREFIJO_OPCIONES}${lista.listName}`, ocupados);
    ocupados.add(opciones);
    insertRecord(survey, fila, { type: "calculate", name: opciones, calculation: formulaOpcionesDeLista(lista.items) });
    fila += 1;
  }
  setCell(survey, fila, "repeat_count", `count-selected(\${${opciones}})`);

  // 2. El código y el texto de cada vuelta, entre las filas directas de la repetición.
  const fin = finDeRepeticion(draft, fila);
  // Solo las filas directas de la repetición: en una sección o repetición de adentro, position(..) es de esa, y sus
  // cálculos de vuelta no se tocan.
  const directas: number[] = [];
  let nivel = 0;
  for (let i = fila + 1; i < fin; i += 1) {
    const t = (getCell(survey, i, "type") ?? "").trim().toLowerCase().replace(/\s+/g, "_");
    if (t === "begin_group" || t === "begin_repeat") nivel += 1;
    else if (t === "end_group" || t === "end_repeat") nivel -= 1;
    else if (nivel === 0) directas.push(i);
  }
  let codigoFila = -1;
  let textoFila = -1;
  let codigo = "";
  for (const i of directas) {
    if ((getCell(survey, i, "type") ?? "").trim() !== "calculate") continue;
    const calc = sinEspacios(getCell(survey, i, "calculation") ?? "");
    if (codigoFila < 0 && /^selected-at\(\$\{[^}]+\},position\(\.\.\)-1\)$/.test(calc)) {
      codigoFila = i;
      codigo = (getCell(survey, i, "name") ?? "").trim();
    }
  }
  if (codigoFila >= 0) {
    for (const i of directas) {
      if ((getCell(survey, i, "type") ?? "").trim() !== "calculate") continue;
      const calc = sinEspacios(getCell(survey, i, "calculation") ?? "");
      if (calc.startsWith(`if(\${${codigo}}=`) || calc.startsWith(`jr:choice-name(\${${codigo}},`)) { textoFila = i; break; }
    }
    setCell(survey, codigoFila, "calculation", formulaCodigoDeVuelta(opciones));
  } else {
    codigo = nombreLibre(`${repeticion}_codigo`, ocupados);
    ocupados.add(codigo);
    codigoFila = fila + 1;
    insertRecord(survey, codigoFila, { type: "calculate", name: codigo, calculation: formulaCodigoDeVuelta(opciones) });
  }
  let texto: string;
  if (textoFila >= 0) {
    texto = (getCell(survey, textoFila, "name") ?? "").trim();
    setCell(survey, textoFila, "calculation", formulaTextoPorLista(codigo, lista.items));
  } else {
    texto = nombreLibre(`${repeticion}_nombre`, ocupados);
    insertRecord(survey, codigoFila + 1, { type: "calculate", name: texto, calculation: formulaTextoPorLista(codigo, lista.items) });
  }
  return { filaRepeticion: fila, opciones, codigo, texto };
}
