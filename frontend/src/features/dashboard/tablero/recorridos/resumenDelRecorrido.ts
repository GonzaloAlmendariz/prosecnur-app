/**
 * Lo que el armado dice de un recorrido y de cada escena sin abrirlos: cuánto dura el recorrido en la reproducción
 * automática y qué lleva cada escena (su composición, sus segundos si los declara y si tiene nota del expositor).
 *
 * La duración es la que usa la presentación (`modelo/tecladoDePresentacion.ts`, `esperaAutomatica`): los segundos de la
 * escena o, si no declara, los que pide leerla (`modelo/tiempoDeLectura.ts`, `segundosDePartida`, de 8 a 60). Una escena por partes reparte esos mismos segundos entre sus partes,
 * así que el total del recorrido es la suma de sus escenas.
 */

import { nombreDeEscena } from "../modelo/operacionesDeEscenas";
import { segundosDePartida, type TextoDeEscena } from "../modelo/tiempoDeLectura";
import type { Escena, Paso } from "../modelo/tipos";

type ConMovimiento = { movimiento: Pick<Escena["movimiento"], "segundos"> } & TextoDeEscena;

/** Segundos de una escena en la reproducción automática. */
export const segundosDeLaEscena = (e: ConMovimiento): number => e.movimiento.segundos ?? segundosDePartida(e);

/**
 * Lo que la duración necesita de una lámina que todavía no es escena (un recorrido listo): sus segundos, sus textos y
 * su bloque.
 */
export const conTextoDelPaso = (p: Pick<Paso, "maqueta" | "duracion" | "titular" | "apoyo" | "puntos" | "foco" | "foco_b">): ConMovimiento => ({
  movimiento: { segundos: p.duracion },
  clase: p.maqueta === "texto" || p.maqueta === "metodologia" ? p.maqueta : null,
  titular: p.titular,
  apoyo: p.apoyo,
  puntos: p.puntos,
  elementos: [],
  encuadre: { pagina: null, principal: null, bloques: [p.foco, p.foco_b].filter((b): b is string => !!b).map((bloque) => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null })) },
});

/** Segundos del recorrido entero en la reproducción automática. */
export function segundosEnAutomatica(escenas: readonly ConMovimiento[]): number {
  return escenas.reduce((suma, e) => suma + segundosDeLaEscena(e), 0);
}

/** "45 s", "1 min 20 s", "2 min", "1 h 5 min". */
export function textoDeDuracion(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return min ? `${h} h ${min} min` : `${h} h`;
  if (min) return s ? `${min} min ${s} s` : `${min} min`;
  return `${s} s`;
}

export const cuentaDeEscenas = (n: number): string => `${n} ${n === 1 ? "escena" : "escenas"}`;

/** "8 escenas, 1 min 4 s en automática". Sin escenas, solo la cuenta. */
export function resumenDelRecorrido(escenas: readonly ConMovimiento[]): string {
  if (!escenas.length) return cuentaDeEscenas(0);
  return `${cuentaDeEscenas(escenas.length)}, ${textoDeDuracion(segundosEnAutomatica(escenas))} en automática`;
}

/**
 * Lo que la escena muestra de verdad: su tipo ("Portada") o cuántos gráficos y cómo se reparten ("1 gráfico",
 * "Dos lado a lado", "Página completa"). Nunca el nombre de un reparto que no se aplicó: una escena de un gráfico se
 * llama igual tenga texto al lado o no (H7 de la revisión de interfaz).
 */
export function loQueMuestra(e: Pick<Escena, "clase" | "composicion"> & { encuadre?: Pick<Escena["encuadre"], "bloques"> }): string {
  if (e.clase || !e.composicion) return nombreDeEscena(e);
  if (e.composicion === "uno-texto" || e.composicion === "uno-ancho") return "1 gráfico";
  return nombreDeEscena(e);
}

/** La línea chica de una escena en el guion: "Portada", "1 gráfico, 12 s", "Dos lado a lado, con nota". */
export function detalleDeEscena(e: Pick<Escena, "clase" | "composicion" | "movimiento" | "nota">): string {
  return [loQueMuestra(e), e.movimiento.segundos === null ? null : textoDeDuracion(e.movimiento.segundos), e.nota.trim() ? "con nota" : null].filter(Boolean).join(", ");
}

/** A qué escena lleva una flecha del guion desde `indice`; `null` si no hay a dónde. */
export function vecinaEnElGuion(total: number, indice: number, paso: -1 | 1): number | null {
  const destino = indice + paso;
  return destino >= 0 && destino < total ? destino : null;
}
