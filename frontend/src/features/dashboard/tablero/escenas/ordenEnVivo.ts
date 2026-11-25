/**
 * Ordenar en vivo (prototipo aprobado, `acciones.js`, "Ordenar" y "Orden original"; `catalogo-comparar.js`,
 * `motivoSinOrdenar`): los gráficos de la escena que lo admiten se ven de mayor a menor. Es presentación de cifras ya
 * publicadas, como el formato del bloque (`modelo/formatoBloque.ts`, `orden`): no pide otra consulta.
 *
 * Igual que "Frente al total" (`modelo/frenteAlTotal.ts`), se aplica sobre una copia del tablero y del recorrido con que
 * se dibuja la escena viva, nunca sobre el documento: el bloque se dibuja con `aspecto.orden = "mayor"`, sus filas se
 * reacomodan con su propio movimiento (`bloques/animacion/useReordenFilas.ts`) y, comparado, sus filas del Total siguen
 * ese orden (`bloques/comparado/comparado.ts`).
 *
 * Se apaga, con su causa, donde el orden no dice nada o no se puede: una escala (su orden es el de la escala), una sola
 * respuesta, un ranking o unas áreas (ya van de mayor a menor), un mapa y los tipos que no dibujan filas por opción.
 *
 * Archivo puro: lo prueba `ordenEnVivo.test.ts`.
 */

import { leerFormato } from "../modelo/formatoBloque";
import { ubicar, type ContextoEnVivo, type EscenaEnVivo, type PreguntaEnVivo } from "../modelo/consultasEnVivo";
import type { Bloque, Recorrido, Tablero, TipoBloque } from "../modelo/tipos";

/** Tipos que dibujan una fila por opción y la ordenan con su formato (`bloques/Barras.tsx`, `filasDeBarras`). */
const ORDENABLES: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple"]);
/** Tipos que ya se dibujan de mayor a menor. */
const YA_ORDENADOS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["ranking", "areas"]);

export const CAUSA_ORDEN_ESCALA = "El orden es el de la escala.";
export const CAUSA_ORDEN_UNA_RESPUESTA = "Tiene una sola respuesta.";
export const CAUSA_ORDEN_YA = "Ya está de mayor a menor.";
export const CAUSA_ORDEN_MAPA = "Un mapa no se ordena.";
export const CAUSA_ORDEN_TIPO = "Este gráfico no se ordena.";

/**
 * Por qué un gráfico no se ordena, o `null`. `pregunta`: la de su consulta, con sus opciones y si es una escala (sin ella,
 * se decide por el tipo).
 */
export function motivoSinOrdenar(b: Pick<Bloque, "tipo" | "consulta" | "aspecto"> | null, pregunta: Pick<PreguntaEnVivo, "opciones" | "ordinal"> | null = null): string | null {
  if (!b || !b.consulta) return CAUSA_ORDEN_TIPO;
  if (b.tipo === "mapa_cobertura" || b.tipo === "mapa_resultado") return CAUSA_ORDEN_MAPA;
  if (YA_ORDENADOS.has(b.tipo)) return CAUSA_ORDEN_YA;
  if (b.tipo === "escala") return CAUSA_ORDEN_ESCALA;
  if (!ORDENABLES.has(b.tipo) || b.consulta.variables.length !== 1) return CAUSA_ORDEN_TIPO;
  if (leerFormato(b.aspecto).orden === "mayor") return CAUSA_ORDEN_YA;
  if (pregunta?.ordinal) return CAUSA_ORDEN_ESCALA;
  // Sin opciones conocidas (una pregunta del tablero publicado que no trae su lista) no se sabe: se decide por el tipo.
  if (pregunta && pregunta.opciones.length === 1) return CAUSA_ORDEN_UNA_RESPUESTA;
  return null;
}

/** Lo que hace falta para decidir si un gráfico se ordena: el tablero y, si se tienen, las preguntas (si es una escala). */
export type ContextoDelOrden = Pick<ContextoEnVivo, "tablero"> & { preguntas?: ContextoEnVivo["preguntas"] };

/** La pregunta de la consulta de un bloque, si es una sola. */
const preguntaDe = (ctx: ContextoDelOrden, b: Bloque): PreguntaEnVivo | null => {
  const v = b.consulta?.variables;
  return v?.length === 1 ? (ctx.preguntas?.get(v[0]) ?? null) : null;
};

/**
 * Por qué el gráfico `id` de la escena viva no se ordena, o `null`. Lo usa el menú de esfera para "Ordenar" (con la
 * fuente de la escena: `{ tablero }` y `{ recorrido }`).
 */
export function motivoSinOrdenarEnLaEscena(ctx: ContextoDelOrden, viva: Pick<EscenaEnVivo, "recorrido">, id: string): string | null {
  const u = ubicar(ctx.tablero, viva.recorrido.graficos, id);
  return u ? motivoSinOrdenar(u.bloque, preguntaDe(ctx, u.bloque)) : CAUSA_ORDEN_TIPO;
}

/** Los bloques de la escena viva que se ordenan (por id). */
export function ordenablesDeLaEscena(ctx: ContextoDelOrden, viva: EscenaEnVivo): Set<string> {
  const ids = new Set(viva.escena.encuadre.bloques.map((x) => x.bloque));
  return new Set([...ids].filter((id) => motivoSinOrdenarEnLaEscena(ctx, viva, id) === null));
}

const ordenado = <B extends Pick<Bloque, "id" | "aspecto">>(b: B, ids: ReadonlySet<string>): B => (ids.has(b.id) ? { ...b, aspecto: { ...b.aspecto, orden: "mayor" } } : b);

/** El tablero y el recorrido con que se dibujan ordenados los gráficos de `ids` (el documento no cambia). */
export function dibujarOrdenados(tablero: Tablero, recorrido: Recorrido, ids: ReadonlySet<string>): { tablero: Tablero; recorrido: Recorrido } {
  if (!ids.size) return { tablero, recorrido };
  return {
    tablero: { ...tablero, paginas: tablero.paginas.map((p) => (p.bloques.some((b) => ids.has(b.id)) ? { ...p, bloques: p.bloques.map((b) => ordenado(b, ids)) } : p)) },
    recorrido: { ...recorrido, graficos: recorrido.graficos.map((g) => ordenado(g, ids)) },
  };
}
