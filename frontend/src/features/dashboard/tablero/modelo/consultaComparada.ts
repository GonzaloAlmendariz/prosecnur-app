/**
 * "Comparar por" de una escena (contrato de escenas, 1.7 y 1.10). Misma derivación que
 * `.tablero_bloque_comparable` y `.tablero_consulta_comparada` en
 * `api/R/dashboard_tablero_escenas.R`; `consultaComparada.test.ts` fija los mismos casos.
 *
 * - Un bloque es comparable si tiene una sola pregunta, sin segmento propio, sin ítems ni
 *   bases comparadas, de frecuencia, múltiple o promedio, y no es un mapa ni un tipo sin datos.
 * - Frecuencia y múltiple pasan a cruce por la pregunta de comparar; promedio sigue siendo
 *   promedio con ese cruce. El resto de la consulta (filtro fijo, base, cortes) se conserva.
 *
 * El navegador no calcula nada: la consulta comparada se pide al motor (en la app, como
 * consulta suelta de `POST /resolver`; en el paquete, ya resuelta).
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import { TIPOS_MAPA, TIPOS_SIN_DATOS } from "./composiciones";
import type { Bloque, Consulta, Medida } from "./tipos";

const MEDIDAS_COMPARABLES: readonly Medida[] = ["frecuencia", "multiple", "promedio"];

/** Por qué un bloque de la escena se dibuja sin comparar. */
export type MotivoSinComparar = "sin_consulta" | "tipo" | "medida" | "varias_preguntas" | "con_segmento" | "con_items" | "compara_bases";

/** ¿"Comparar por" se aplica al bloque? `null` si sí; si no, el motivo. */
export function motivoSinComparar(bloque: Pick<Bloque, "tipo" | "consulta">): MotivoSinComparar | null {
  const q = bloque.consulta;
  if (!q) return "sin_consulta";
  if ((TIPOS_SIN_DATOS as readonly string[]).includes(bloque.tipo) || (TIPOS_MAPA as readonly string[]).includes(bloque.tipo)) return "tipo";
  // Un bloque ya partido por otra pregunta lo dice así, aunque su medida sea la de un cruce.
  if (q.cruce !== null) return "con_segmento";
  if (!MEDIDAS_COMPARABLES.includes(q.medida)) return "medida";
  if (q.variables.length !== 1) return "varias_preguntas";
  if (q.items.length) return "con_items";
  if (q.comparar_bases?.length) return "compara_bases";
  return null;
}

export function esComparable(bloque: Pick<Bloque, "tipo" | "consulta">): boolean {
  return motivoSinComparar(bloque) === null;
}

/** La consulta del bloque partida por `comparar` (1.10). */
export function consultaComparada(consulta: Consulta, comparar: string): Consulta {
  return { ...consulta, medida: consulta.medida === "promedio" ? "promedio" : "cruce", cruce: comparar };
}

/**
 * El bloque que se dibuja al comparar: frecuencia y múltiple como barras agrupadas por opción (una barra por grupo,
 * como el prototipo), con la base de cada grupo en la leyenda; promedio como barras por segmento. Conserva el id
 * para que su carga se encuentre.
 */
export function bloqueComparado(bloque: Bloque, comparar: string): Bloque {
  if (!bloque.consulta) return bloque;
  const consulta = consultaComparada(bloque.consulta, comparar);
  if (consulta.medida === "promedio") return { ...bloque, tipo: "barras", consulta };
  // La leyenda lleva la base de cada grupo (diseño de escenas, "comparar por"): el motor la publica en cada celda.
  return { ...bloque, tipo: "cruce", consulta, aspecto: { ...bloque.aspecto, modo_cruce: "agrupadas", ley_con_base: true } };
}
