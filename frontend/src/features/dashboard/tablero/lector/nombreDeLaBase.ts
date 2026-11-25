/**
 * Cómo se nombra una base en una frase (prueba con un estudio real, R16). El rótulo del motor para la base principal
 * ya empieza con "Base" ("Base", "Base principal"): pegarlo detrás de "la base" daba "casos en la base Base" y "Fijar
 * la base Base". Un rótulo que empieza con "Base" se dice en minúscula tras "la" ("en la base principal"); los demás,
 * con su nombre ("en la base Docentes").
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components` (lo usa el tablero publicado).
 */

const EMPIEZA_CON_BASE = /^base(\s|$)/i;

/** "la base principal", "la base", "la base Docentes". */
export function laBase(rotulo: string): string {
  const limpio = rotulo.replace(/\s+/g, " ").trim();
  if (!limpio) return "la base";
  if (EMPIEZA_CON_BASE.test(limpio)) return `la ${limpio.charAt(0).toLocaleLowerCase("es")}${limpio.slice(1)}`;
  return `la base ${limpio}`;
}

/** "en la base principal", "en la base Docentes". */
export const enLaBase = (rotulo: string): string => `en ${laBase(rotulo)}`;

/** Rótulo del botón que fija la base: "Fijar la base principal", "Fijar la base Docentes". */
export const fijarLaBase = (rotulo: string): string => `Fijar ${laBase(rotulo)}`;
