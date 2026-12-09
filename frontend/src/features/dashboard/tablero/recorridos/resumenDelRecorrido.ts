/**
 * Lo que el armado dice de un recorrido y de cada escena sin abrirlos: cuánto dura el recorrido en la reproducción
 * automática y qué lleva cada escena (su composición, sus segundos si los declara y si tiene nota del expositor).
 *
 * La duración es la que usa la presentación (`modelo/tecladoDePresentacion.ts`, `esperaAutomatica`): los segundos de la
 * escena o, si no declara, `DURACION_DE_PARTIDA`. Una escena por partes reparte esos mismos segundos entre sus partes,
 * así que el total del recorrido es la suma de sus escenas.
 */

import { nombreDeEscena } from "../modelo/operacionesDeEscenas";
import { DURACION_DE_PARTIDA } from "../modelo/tecladoDePresentacion";
import type { Escena } from "../modelo/tipos";

type ConMovimiento = { movimiento: Pick<Escena["movimiento"], "segundos"> };

/** Segundos de una escena en la reproducción automática. */
export const segundosDeLaEscena = (e: ConMovimiento): number => e.movimiento.segundos ?? DURACION_DE_PARTIDA;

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

/** La línea chica de una escena en el guion: "Portada", "Gráfico y texto, 12 s", "Lado a lado, con nota". */
export function detalleDeEscena(e: Pick<Escena, "clase" | "composicion" | "movimiento" | "nota">): string {
  return [nombreDeEscena(e), e.movimiento.segundos === null ? null : textoDeDuracion(e.movimiento.segundos), e.nota.trim() ? "con nota" : null].filter(Boolean).join(", ");
}

/** A qué escena lleva una flecha del guion desde `indice`; `null` si no hay a dónde. */
export function vecinaEnElGuion(total: number, indice: number, paso: -1 | 1): number | null {
  const destino = indice + paso;
  return destino >= 0 && destino < total ? destino : null;
}
