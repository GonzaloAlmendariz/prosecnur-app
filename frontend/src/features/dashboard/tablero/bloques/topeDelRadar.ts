/**
 * Tope del radar en porcentaje: el escalón redondo (20, 40, 60, 80 o 100 %) que alcanza a la mayor cifra dibujada, para
 * que un radar con cifras entre 6 y 32 % no quede como un contorno diminuto en el centro. Los anillos llevan su valor
 * escrito, así que el tope se lee siempre. Con un cruce, el mismo tope para todos los grupos (y para el Total, si se
 * dibuja): se compara la forma de los contornos sobre una sola escala.
 *
 * Decisión reversible: `ESCALONES_DEL_RADAR` en `[1]` vuelve al radar de 0 a 100 %. En un promedio no cambia nada: la
 * escala es la de la pregunta.
 *
 * Archivo puro: lo prueba `topeDelRadar.test.ts`.
 */

import { formatoDecimal } from "../modelo/formato";
import type { EscalaDelIndicador } from "./indicador";

/** Escalones del tope, en proporción. */
export const ESCALONES_DEL_RADAR: readonly number[] = [0.2, 0.4, 0.6, 0.8, 1];

/** El tope de un radar en porcentaje: el menor escalón que alcanza a la mayor cifra (sin cifras, el último). */
export function topeDelRadar(valores: readonly number[]): number {
  const finitos = valores.filter((v) => Number.isFinite(v));
  const ultimo = ESCALONES_DEL_RADAR[ESCALONES_DEL_RADAR.length - 1] ?? 1;
  if (!finitos.length) return ultimo;
  const mayor = Math.max(...finitos);
  // Una cifra que es justo el escalón cabe en él (con una tolerancia de redondeo).
  return ESCALONES_DEL_RADAR.find((e) => mayor <= e + 1e-9) ?? ultimo;
}

/** La escala del dibujo: en porcentaje, de 0 al tope; en un promedio, la de la pregunta. */
export function escalaDelRadar(escala: EscalaDelIndicador, valores: readonly number[]): EscalaDelIndicador {
  return escala.tipo === "proporcion" ? { tipo: "promedio", min: 0, max: topeDelRadar(valores) } : escala;
}

/**
 * Los anillos (de los cuatro del radar, en fracción del radio) que llevan su valor escrito: el del medio y el del tope.
 * Con los cuatro, en un radar chico los rótulos se apiñan.
 */
export const ANILLOS_CON_ROTULO: readonly number[] = [0.5, 1];

/** El valor de cada anillo rotulado, escrito como se lee: "20 %", "40 %"... o, en un promedio, "3", "5"... */
export function rotulosDeLosAnillos(escala: EscalaDelIndicador, porcentaje: boolean, anillos: readonly number[] = ANILLOS_CON_ROTULO): { f: number; texto: string }[] {
  return anillos.map((f) => {
    const v = escala.min + (escala.max - escala.min) * f;
    if (porcentaje) return { f, texto: `${Math.round(v * 100)} %` };
    return { f, texto: Number.isInteger(Math.round(v * 100) / 100) ? String(Math.round(v)) : formatoDecimal(v, 1) };
  });
}
