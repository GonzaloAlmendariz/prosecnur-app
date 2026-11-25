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

/**
 * Tipos de varias preguntas que la app compara en vivo (tanda 4 del diseño de comparar gráficos): la escala de varias
 * preguntas (batería), el radar y la tabla de varias preguntas. El motor ya parte cada pregunta por la de comparar
 * (consulta CB o P: `.tablero_partes_de_variables` pasa el cruce a cada parte). La regla guardada y su gemela en R no
 * cambian hasta la tanda 8 (guardar y publicar): un tablero publicado sigue sin compararlos y lo dice.
 */
const VARIAS_EN_VIVO: readonly string[] = ["escala", "radar", "tabla"];
const MEDIDAS_DE_VARIAS: readonly Medida[] = ["frecuencia", "promedio"];

/**
 * ¿"Comparar por" se aplica al bloque cuando las cifras las pide la app al motor? La de `motivoSinComparar` y, además,
 * la batería, el radar y la tabla de varias preguntas sin ítems. `null` si sí; si no, el motivo.
 */
export function motivoSinCompararEnVivo(bloque: Pick<Bloque, "tipo" | "consulta">): MotivoSinComparar | null {
  const motivo = motivoSinComparar(bloque);
  const q = bloque.consulta;
  if (motivo !== "varias_preguntas" || !q) return motivo;
  if (!VARIAS_EN_VIVO.includes(bloque.tipo) || !MEDIDAS_DE_VARIAS.includes(q.medida) || q.variables.length < 2) return motivo;
  if (q.items.length) return "con_items";
  if (q.comparar_bases?.length) return "compara_bases";
  return null;
}

/** La consulta del bloque partida por `comparar` (1.10). */
export function consultaComparada(consulta: Consulta, comparar: string): Consulta {
  return { ...consulta, medida: consulta.medida === "promedio" ? "promedio" : "cruce", cruce: comparar };
}

/**
 * El bloque que se dibuja al comparar: frecuencia y múltiple como barras agrupadas por opción (una barra por grupo,
 * como el prototipo); la base de cada grupo la pinta el bloque siempre que el motor la publique; promedio como barras por segmento. Conserva el id
 * para que su carga se encuentre.
 */
export function bloqueComparado(bloque: Bloque, comparar: string): Bloque {
  if (!bloque.consulta) return bloque;
  const consulta = consultaComparada(bloque.consulta, comparar);
  // Varias preguntas (en vivo): el mismo tipo con cada pregunta partida por la de comparar; lo dibuja la forma de la regla.
  if (bloque.consulta.variables.length > 1) return { ...bloque, consulta };
  if (consulta.medida === "promedio") return { ...bloque, tipo: "barras", consulta };
  return { ...bloque, tipo: "cruce", consulta, aspecto: { ...bloque.aspecto, modo_cruce: "agrupadas" } };
}
