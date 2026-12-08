// Qué preguntas y columnas ofrece el asistente de filtros (práctica del hogar, 2026-12-08). Lógica pura.
//   - Destinos: preguntas de selección o de orden, que filtran sus opciones.
//   - Candidatas: preguntas de selección anteriores a la filtrada; "Marcadas en otra pregunta" y "Sin las ya marcadas"
//     solo sirven con las que usan la misma lista (H10).
//   - Numéricas: enteros, decimales, rangos y cálculos que no son claramente texto (H11).
//   - Columnas numéricas: las de choices que la lista ya llena con números (H11).
//   - Habilitadoras: las preguntas, con sus respuestas, que pueden habilitar una opción de un filtro por opción (H3).

import type { XlsformEditorSheet } from "../../../api/multiIntegrado";
import type { BuilderNode, BuilderStructure } from "../types";
import { esDestinoDeFiltro, esPreguntaDeSeleccion, mapaPorNombre, opcionesDe, tituloDePregunta, type Entrada, type Respuesta, type TipoFiltro } from "./modeloFiltros";
import type { AsignacionOpcion } from "./porOpcion";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";

export type PreguntaDestino = PreguntaElegible & { fila: number; lista: string; tipoFiltro: TipoFiltro | null };

/** Las candidatas que usan la lista `lista`. Sin lista, todas. */
export function candidatasDeLaLista(candidatas: readonly PreguntaElegible[], lista: string | undefined): PreguntaElegible[] {
  return lista ? candidatas.filter((c) => c.lista === lista) : [...candidatas];
}

const NUMERICAS = new Set(["integer", "decimal", "range"]);
/** Funciones cuyo resultado es texto o fecha: un cálculo que empieza con ellas no es un número. */
const FUNCION_DE_TEXTO = /^(concat|join|substr|substring-before|substring-after|normalize-space|translate|string|uuid|format-date|format-date-time|jr:choice-name|selected-at|today|now|digest|base64-decode|upper-case|lower-case)\s*\(/i;
const LITERAL = /^(['"])(.*)\1$/s;
const REF = /^\$\{\s*([^}\s]+)\s*\}$/;

/**
 * ¿La respuesta es un número? Enteros, decimales y rangos sí. Un cálculo sí, salvo que sea claramente texto: empieza
 * con una función de texto (concat, join…), es un texto entre comillas o copia una pregunta que no es numérica.
 */
export function esRespuestaNumerica(n: BuilderNode, porNombre: ReadonlyMap<string, BuilderNode>, vistos: Set<string> = new Set()): boolean {
  if (n.kind !== "question" && n.kind !== "calculate") return false;
  if (NUMERICAS.has(n.typeInfo.base)) return true;
  if (n.typeInfo.base !== "calculate") return false;
  const calculo = (n.calculation ?? "").trim();
  if (!calculo || FUNCION_DE_TEXTO.test(calculo)) return false;
  const literal = LITERAL.exec(calculo);
  if (literal) return /^-?\d+(\.\d+)?$/.test(literal[2]!.trim());
  const ref = REF.exec(calculo);
  if (ref) {
    const otra = porNombre.get(ref[1]!);
    if (!otra || vistos.has(otra.name)) return false;
    vistos.add(n.name);
    return esRespuestaNumerica(otra, porNombre, vistos);
  }
  return true;
}

/** Columnas de choices que no guardan un número de la opción: la identifican, la rotulan o adjuntan medios. */
const NO_ES_NUMERO = /^(list_name|name|label|hint|image|audio|video|big-image|media)(::|$)/i;

/** Columnas de choices que la lista llena con números (todas sus celdas llenas lo son), de la más llena a la menos. */
export function columnasNumericasDeLista(choices: XlsformEditorSheet, lista: string): string[] {
  const iL = choices.columns.indexOf("list_name");
  if (iL < 0 || !lista) return [];
  const filas = choices.rows.filter((r) => (r[iL] ?? "").trim() === lista);
  const out: { columna: string; llenas: number }[] = [];
  choices.columns.forEach((columna, i) => {
    if (NO_ES_NUMERO.test(columna)) return;
    const valores = filas.map((r) => (r[i] ?? "").trim()).filter(Boolean);
    if (valores.length && valores.every((v) => /^-?\d+(\.\d+)?$/.test(v))) out.push({ columna, llenas: valores.length });
  });
  return out.sort((a, b) => b.llenas - a.llenas).map((x) => x.columna);
}

/** Preguntas que ofrece el asistente para un formulario: destinos, candidatas y numéricas de cada pregunta. */
export function preguntasElegibles(structure: BuilderStructure | null, conFiltro: ReadonlyMap<string, TipoFiltro> = new Map()) {
  const outline = structure?.outline ?? [];
  const porNombre = mapaPorNombre(structure);
  const seleccion = outline.filter(esPreguntaDeSeleccion);
  const elegible = (n: BuilderNode): PreguntaElegible => ({
    name: n.name, titulo: tituloDePregunta(n, porNombre), baseType: n.typeInfo.base, lista: n.typeInfo.listName, tieneFiltro: conFiltro.has(n.name),
  });
  // Reciben filtro las de selección y las de orden; de pregunta previa solo sirven las de selección.
  const destinos: PreguntaDestino[] = outline.filter(esDestinoDeFiltro)
    .map((n) => ({ ...elegible(n), fila: n.rowIndex, lista: n.typeInfo.listName, tipoFiltro: conFiltro.get(n.name) ?? null }));
  const filaDe = (name: string) => porNombre.get(name)?.rowIndex ?? Infinity;
  const candidatasDe = (name: string): PreguntaElegible[] => {
    const fila = filaDe(name);
    return seleccion.filter((n) => n.rowIndex < fila).map(elegible);
  };
  // "Según un número" (E19 paso 5): enteros, decimales, rangos y cálculos numéricos anteriores a la pregunta filtrada.
  const numericasDe = (name: string): PreguntaElegible[] => {
    const fila = filaDe(name);
    return outline
      .filter((n) => n.rowIndex < fila && esRespuestaNumerica(n, porNombre))
      .map((n) => ({ name: n.name, titulo: tituloDePregunta(n, porNombre), baseType: n.typeInfo.base }));
  };
  return { porNombre, destinos, candidatasDe, numericasDe };
}

/** Una pregunta que puede habilitar una opción de un filtro por opción, con sus respuestas. */
export type PreguntaHabilitadora = { name: string; titulo: string; respuestas: Respuesta[] };

/**
 * Las preguntas que pueden habilitar opciones: las candidatas con su lista y, después, las que el filtro ya nombra
 * (aunque no estén entre las candidatas). Sin respuestas no sirven: no hay qué elegir.
 */
export function preguntasHabilitadoras(
  candidatas: readonly PreguntaElegible[],
  entradas: readonly Entrada[],
  choices: XlsformEditorSheet,
): PreguntaHabilitadora[] {
  const out: PreguntaHabilitadora[] = [];
  for (const c of candidatas) {
    if (!c.lista) continue;
    const respuestas = opcionesDe(choices, c.lista).map((o) => ({ codigo: o.codigo, etiqueta: o.etiqueta }));
    if (respuestas.length) out.push({ name: c.name, titulo: c.titulo, respuestas });
  }
  for (const e of entradas) {
    if (out.some((p) => p.name === e.nombre) || !e.respuestas?.length) continue;
    out.push({ name: e.nombre, titulo: e.etiqueta, respuestas: e.respuestas });
  }
  return out;
}

/**
 * La condición con que arranca una opción que deja de mostrarse siempre: la pregunta que más usan las demás opciones
 * (o la primera que hay) y su primera respuesta. null si no hay ninguna pregunta que pueda habilitarla.
 */
export function condicionPorDefecto(asignaciones: Readonly<Record<string, AsignacionOpcion>>, preguntas: readonly PreguntaHabilitadora[]): AsignacionOpcion | null {
  const usos = new Map<string, number>();
  for (const a of Object.values(asignaciones)) if (a.pregunta) usos.set(a.pregunta, (usos.get(a.pregunta) ?? 0) + 1);
  const masUsada = [...usos.entries()].sort((x, y) => y[1] - x[1]).map(([q]) => preguntas.find((p) => p.name === q)).find(Boolean);
  const p = masUsada ?? preguntas[0];
  const primera = p?.respuestas[0];
  return p && primera ? { pregunta: p.name, valores: [primera.codigo] } : null;
}
