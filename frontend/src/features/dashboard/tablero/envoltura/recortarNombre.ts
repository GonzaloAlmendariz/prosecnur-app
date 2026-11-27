/**
 * Nombre de una pestaña recortado por palabra: si no cabe en `max` caracteres se queda con las palabras enteras que
 * sí caben (la primera siempre, aunque la parta). El nombre completo lo conserva quien lo pinta, en `title` y en el
 * nombre accesible.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

export const LARGO_PESTANA = 26;

/** Lo que cabe en una pestaña del lector, que parte su nombre en dos líneas (`PestanasDelTablero`). */
export const LARGO_PESTANA_DOS_LINEAS = 48;

export function recortarPorPalabra(nombre: string, max: number = LARGO_PESTANA): { texto: string; recortado: boolean } {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  if (limpio.length <= max) return { texto: limpio, recortado: false };
  const corte = limpio.lastIndexOf(" ", max);
  const texto = (corte > 0 ? limpio.slice(0, corte) : limpio.slice(0, max)).replace(/[\s,;:.]+$/, "");
  return { texto, recortado: true };
}
