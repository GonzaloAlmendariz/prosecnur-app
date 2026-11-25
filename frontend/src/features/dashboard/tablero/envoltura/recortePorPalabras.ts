/**
 * El título del tablero en una línea (cabecera compacta, R18): las primeras palabras completas que caben, sin una
 * palabra colgante al final ("de", "y") ni puntuación suelta, y sin puntos suspensivos. El texto entero queda para el
 * lector de pantalla y el `title`.
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components`.
 */

import { COLGANTES } from "../escenas/marco";

/** El texto entero si cabe; si no, el recorte por palabras más largo que cabe (al menos la primera palabra). */
export function recortePorPalabras(texto: string, cabe: (t: string) => boolean): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (!limpio || cabe(limpio)) return limpio;
  const palabras = limpio.split(" ");
  const out: string[] = [];
  for (const p of palabras) {
    if (out.length && !cabe([...out, p].join(" "))) break;
    out.push(p);
  }
  while (out.length > 1 && COLGANTES.has(out[out.length - 1].toLocaleLowerCase("es").replace(/[.,;:¿?¡!]+$/, ""))) out.pop();
  return out.join(" ").replace(/[\s.,;:¿¡-]+$/, "");
}
