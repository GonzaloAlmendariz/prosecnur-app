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
import type { Bloque, Consulta, Filtro, ItemDeCifra, Medida } from "./tipos";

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

/** La regla de la tanda 4: batería, radar y tabla de varias preguntas sin ítems. */
function motivoDeVarias(bloque: Pick<Bloque, "tipo" | "consulta">): MotivoSinComparar | null {
  const motivo = motivoSinComparar(bloque);
  const q = bloque.consulta;
  if (motivo !== "varias_preguntas" || !q) return motivo;
  if (!VARIAS_EN_VIVO.includes(bloque.tipo) || !MEDIDAS_DE_VARIAS.includes(q.medida) || q.variables.length < 2) return motivo;
  if (q.items.length) return "con_items";
  if (q.comparar_bases?.length) return "compara_bases";
  return null;
}

/**
 * De dónde salen las cifras de cada grupo de un gráfico comparado en vivo (diseño de comparar gráficos, 2.2 y 5, y la
 * decisión de Gonzalo del 2026-11-24):
 *
 * - `cruce` (C, CB, P): la consulta del gráfico partida por la pregunta de comparar. Porcentajes y promedios.
 * - `grupos` (F): la consulta del gráfico una vez por grupo, con el filtro del grupo, en un solo pedido. Media y conteo,
 *   líneas, dispersión, y el cruce y el mapa de calor en paneles. Sin tarjeta de diferencias.
 * - `items` (C por ítem): una fila de cifras con algún ítem de porcentaje o de promedio de escala, cada uno partido por
 *   la pregunta de comparar. Si la fila trae además medias o conteos, solo esos ítems se piden grupo por grupo (F);
 *   un porcentaje nunca sale de F si la fila tiene un cruce (revisión metodológica del 2026-11-24, M1).
 * - `mapas` (M): el mapa y las áreas ordenadas, pedidos por id con el grupo como filtro declarado (la consulta suelta no
 *   trae el territorio).
 * - `paneles_o_sustitucion`: un cruce o un mapa de calor. Con pocos grupos, paneles por `grupos`; si no, se parte por la
 *   pregunta de comparar en lugar de la suya (C) y el gráfico lo dice.
 *
 * `null`: no se compara en vivo (lo dice `motivoSinComparar`). Archivo puro: lo prueba `consultaComparada.test.ts`.
 */
export type ViaDeComparar = "cruce" | "grupos" | "items" | "mapas" | "paneles_o_sustitucion";

const MEDIDAS_DE_ITEMS: readonly Medida[] = ["frecuencia", "multiple", "promedio"];
const TIPOS_DE_UNA_CIFRA: readonly string[] = ["cifra", "hallazgo"];

/** ¿El ítem de una fila de cifras sale del cruce (porcentaje o promedio de escala de una pregunta)? Si no, grupo por grupo. */
export const itemPorCruce = (it: Pick<ItemDeCifra, "medida" | "variables">): boolean => MEDIDAS_DE_ITEMS.includes(it.medida) && it.variables.length === 1;

export function viaEnVivo(bloque: Pick<Bloque, "tipo" | "consulta">): ViaDeComparar | null {
  if (motivoDeVarias(bloque) === null) return "cruce";
  const q = bloque.consulta;
  if (!q || q.comparar_bases?.length) return null;
  if ((TIPOS_MAPA as readonly string[]).includes(bloque.tipo)) return q.cruce === null && !q.items.length ? "mapas" : null;
  if ((bloque.tipo === "cruce" || bloque.tipo === "mapa_calor") && q.cruce !== null && !q.items.length) return "paneles_o_sustitucion";
  if ((bloque.tipo === "lineas" || bloque.tipo === "dispersion") && q.cruce !== null && !q.items.length) return "grupos";
  if (bloque.tipo === "fila_cifras" && q.items.length) return q.items.some(itemPorCruce) ? "items" : "grupos";
  if (TIPOS_DE_UNA_CIFRA.includes(bloque.tipo) && (q.medida === "media" || q.medida === "conteo") && q.cruce === null && q.variables.length <= 1 && !q.items.length) return "grupos";
  return null;
}

/**
 * ¿"Comparar por" se aplica al bloque cuando las cifras las pide la app al motor? La de `motivoSinComparar` y, además,
 * los de `viaEnVivo`: batería, radar y tabla de varias preguntas (tanda 4); media y conteo, fila de cifras, líneas,
 * dispersión, cruce, mapa de calor, mapas y áreas (tanda 6). `null` si sí; si no, el motivo.
 */
export function motivoSinCompararEnVivo(bloque: Pick<Bloque, "tipo" | "consulta">): MotivoSinComparar | null {
  return viaEnVivo(bloque) !== null ? null : motivoDeVarias(bloque);
}

/** ¿Las cifras de sus grupos salen del cruce (C)? Solo esas cuentan el segmento de comparar en el tope del pedido. */
export const comparaPorCruce = (bloque: Pick<Bloque, "tipo" | "consulta">): boolean => viaEnVivo(bloque) === "cruce";

/** La consulta de un grupo (F): la misma del gráfico con el filtro del grupo, sin "comparar con el total". */
export function consultaDelGrupo(consulta: Consulta, filtro: Filtro): Consulta {
  return { ...consulta, filtro: { ...filtro }, comparar_total: false };
}

/** La consulta de un ítem de una fila de cifras partida por la pregunta de comparar (C o P por ítem). */
export function consultaDelItem(consulta: Consulta, item: ItemDeCifra, comparar: string): Consulta {
  return { ...consulta, medida: item.medida === "promedio" ? "promedio" : "cruce", variables: [...item.variables], cruce: comparar, items: [], comparar_total: false };
}

/** Un cruce o un mapa de calor partido por la pregunta de comparar en lugar de la suya (sustitución). */
export function consultaSustituida(consulta: Consulta, comparar: string): Consulta {
  return { ...consulta, cruce: comparar, comparar_total: false };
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
  // Lo que no sale del cruce (grupos, ítems, mapas, paneles): se dibuja el mismo gráfico, con las cifras de cada grupo.
  if (viaEnVivo(bloque) !== "cruce") return bloque;
  const consulta = consultaComparada(bloque.consulta, comparar);
  // Varias preguntas (en vivo): el mismo tipo con cada pregunta partida por la de comparar; lo dibuja la forma de la regla.
  if (bloque.consulta.variables.length > 1) return { ...bloque, consulta };
  if (consulta.medida === "promedio") return { ...bloque, tipo: "barras", consulta };
  return { ...bloque, tipo: "cruce", consulta, aspecto: { ...bloque.aspecto, modo_cruce: "agrupadas" } };
}
