/**
 * De dónde lee el editor los formatos y las paletas del tablero. Hoy, de nadie: el catálogo llega con el frente de
 * formatos (`modelo/formatosDeTablero.ts`) y al unirse se importa aquí, en este archivo solo.
 */

import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import type { FormatoDeTablero, PaletaDeTablero } from "./catalogo";

export const CATALOGO_DE_FORMATOS: readonly FormatoDeTablero[] = [];
export const CATALOGO_DE_PALETAS: readonly PaletaDeTablero[] = [];

/** Aviso o consejo de buenas prácticas sobre la apariencia elegida (frente de buenas prácticas). */
export type AvisoDeApariencia = { nivel: "aviso" | "consejo"; texto: string };

/** Hoy no hay reglas: llegan con `modelo/buenasPracticas.ts` y se conectan aquí. */
export function avisosDeApariencia(_tablero: Tablero, _fuente: FuenteDelTablero | null): AvisoDeApariencia[] {
  return [];
}
