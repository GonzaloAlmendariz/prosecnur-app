/**
 * Avisos de buenas prácticas sobre la apariencia elegida. Los define el frente de buenas prácticas
 * (`modelo/buenasPracticas.ts`, `avisosDeApariencia`); al unirse se importan aquí, en este archivo solo.
 */

import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";

/** Aviso o consejo de buenas prácticas sobre la apariencia elegida. */
export type AvisoDeApariencia = { nivel: "aviso" | "consejo"; texto: string };

/** Hoy no hay reglas: llegan con `modelo/buenasPracticas.ts`. */
export function avisosDeApariencia(_tablero: Tablero, _fuente: FuenteDelTablero | null): AvisoDeApariencia[] {
  return [];
}
