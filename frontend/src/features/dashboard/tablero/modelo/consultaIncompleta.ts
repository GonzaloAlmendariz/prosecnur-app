/**
 * ¿A la consulta de un bloque le falta algo que el motor exige? Un bloque a medio armar (un mapa de calor con sus
 * preguntas y sin "Comparar por", un cruce sin segmento, unas líneas sin eje) no se pide al motor: R lo rechazaría
 * con `E_TABLERO_CONSULTA` y el bloque ya sabe qué le falta. Lo usan los dos lados con la misma definición:
 *
 * - quien arma los pedidos (`estado/useResultados.ts`, `pedidoDePagina`) deja fuera la consulta incompleta y da
 *   al bloque una carga lista sin resultado;
 * - el bloque (`bloques/MapaCalor.tsx` y los demás que dibujan su estado por completar) decide con esto qué pedir.
 *
 * Solo lo que el motor exige para calcular: la cifra que se compara (una opción, una agrupación o el promedio) se
 * elige sobre el resultado ya calculado y no cuenta aquí.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { Bloque, TipoBloque } from "./tipos";

/** Lo que le falta a la consulta: la pregunta o la pregunta que la parte (segmento o eje). */
export type FaltaEnLaConsulta = "pregunta" | "segmento";

/** Tipos partidos siempre por un segmento o un eje (`consulta.cruce`). */
const PARTIDOS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cruce", "mapa_calor", "lineas", "dispersion"]);

/** `null` si la consulta se puede pedir; si no, lo que le falta. Un bloque sin consulta no se pide nunca. */
export function faltaEnLaConsulta(bloque: Pick<Bloque, "tipo" | "consulta">): FaltaEnLaConsulta | null {
  const c = bloque.consulta;
  if (!c) return null;
  const comparaBases = (c.comparar_bases?.length ?? 0) > 0;
  if (c.variables.length === 0 && c.items.length === 0 && c.medida !== "conteo" && !comparaBases) return "pregunta";
  // La medida `cruce` necesita su segmento en cualquier tipo: el motor la rechaza sin él.
  if ((PARTIDOS.has(bloque.tipo) || c.medida === "cruce") && !c.cruce) return "segmento";
  return null;
}

/** ¿La consulta del bloque está completa para pedirla al motor? */
export const consultaCompleta = (bloque: Pick<Bloque, "tipo" | "consulta">): boolean => faltaEnLaConsulta(bloque) === null;
