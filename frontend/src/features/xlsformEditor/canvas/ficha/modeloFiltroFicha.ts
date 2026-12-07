// Filtro "según otra respuesta" desde la ficha (flujos 2026-12-07). Antes, filtrar las provincias por el departamento
// pedía ir a Filtros de opciones, abrir "Nuevo filtro", elegir la forma, la madre y la columna, y marcar opción por
// opción. Aquí se elige la pregunta de la que dependen y el editor hace el resto cuando los códigos lo permiten:
// - si la lista ya trae una columna con los códigos de la madre (vino del Banco o se pegó), la usa;
// - si no, crea la columna y asigna cada opción a la respuesta cuyo código es el comienzo del suyo (0401 con 04).
// Lo que quede sin asignar se dice con su número, y se completa en Filtros de opciones.

import type { BuilderNode, BuilderStructure, XlsformEditorWorkbook } from "../../types";
import { aplicarCascada, asignacionesActuales, codigosDeRespuestas, columnaSugerida, columnaYaLlena, esSeleccionMultiple } from "../../choiceFilters/cascada";
import { asignarCascadaPorCodigo } from "../../choiceFilters/escrituraFiltros";

/** Preguntas de selección anteriores a la fila, con lista propia: de ellas puede depender el filtro. */
export function madresPosibles(structure: BuilderStructure | null, fila: number, listaHija: string): BuilderNode[] {
  if (!structure) return [];
  return structure.outline.filter((n) =>
    n.rowIndex < fila
    && (n.typeInfo.base === "select_one" || n.typeInfo.base === "select_multiple")
    && !!n.typeInfo.listName
    && n.typeInfo.listName !== listaHija,
  );
}

export type ResultadoFiltroFicha = {
  libro: XlsformEditorWorkbook;
  columna: string;
  /** La columna ya estaba llena: no se asignó nada nuevo. */
  yaLlena: boolean;
  /** Opciones de la lista que quedaron con una respuesta de la madre. */
  asignadas: number;
  /** Opciones de la lista sin respuesta de la madre (no aparecerán hasta asignarlas). */
  sinAsignar: number;
  total: number;
};

/** Escribe el filtro de la fila `fila` para que sus opciones dependan de la respuesta a `madre`. */
export function filtrarSegun(libro: XlsformEditorWorkbook, fila: number, listaHija: string, madre: string): ResultadoFiltroFicha {
  const codigosMadre = codigosDeRespuestas(libro, madre);
  const madreMultiple = esSeleccionMultiple(libro.survey, madre);
  const llena = columnaYaLlena(libro.choices, listaHija, codigosMadre);
  const columna = llena?.columna ?? columnaSugerida(libro.choices, madre);
  let out = aplicarCascada(libro, fila, listaHija, { madre, columna, asignaciones: {}, madreMultiple });
  if (!llena) out = asignarCascadaPorCodigo(out, listaHija, columna, codigosMadre).wb;
  const valores = Object.values(asignacionesActuales(out.choices, listaHija, columna));
  const asignadas = valores.filter((v) => v.trim()).length;
  return { libro: out, columna, yaLlena: !!llena, asignadas, sinAsignar: valores.length - asignadas, total: valores.length };
}

/** Lo que pasó, en una frase: con cuántas opciones quedó el filtro y qué falta. */
export function fraseResultado(r: Pick<ResultadoFiltroFicha, "yaLlena" | "asignadas" | "sinAsignar" | "total">, madre: string): string {
  const op = (n: number) => `${n} ${n === 1 ? "opción" : "opciones"}`;
  if (!r.total) return "La lista todavía no tiene opciones.";
  if (!r.asignadas) return `Ninguna opción tiene todavía su respuesta de "${madre}": se asignan en Filtros de opciones.`;
  const origen = r.yaLlena ? "La lista ya traía la columna" : "Se asignaron por el código";
  if (!r.sinAsignar) return `${origen}: las ${r.total} opciones quedaron con su respuesta de "${madre}".`;
  return `${origen}: ${op(r.asignadas)} de ${r.total} quedaron con su respuesta de "${madre}". ${op(r.sinAsignar)} no ${r.sinAsignar === 1 ? "aparecerá" : "aparecerán"} hasta asignarlas en Filtros de opciones.`;
}
