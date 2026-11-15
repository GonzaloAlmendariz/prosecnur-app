/**
 * Z9: hasta dónde llega el mapa que se ve. Con el cajón de tablas abierto, la escala, el zoom y la leyenda suben por
 * encima de él (B18), pero los nombres del lienzo seguían usando el alto entero del Canvas y "Ate" caía sobre "10 km".
 * El borde libre de abajo es el más alto de esos controles flotantes, con aire; sin ninguno, el pie de siempre.
 */
export const AIRE_SOBRE_CONTROLES = 8;
/** El margen inferior de siempre (sin controles medidos): el que usaban los rótulos de distrito. */
export const MARGEN_INFERIOR = 52;

export function bordeLibreAbajo(alto: number, topesDeControles: readonly (number | null | undefined)[]): number {
  const topes = topesDeControles.filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0 && t < alto);
  const porDefecto = alto - MARGEN_INFERIOR;
  if (!topes.length) return porDefecto;
  return Math.min(porDefecto, Math.min(...topes) - AIRE_SOBRE_CONTROLES);
}

/**
 * Z9: hasta dónde se ve el mapa, aunque haya controles encima. Con el cajón abierto, el pie (escala y zoom) queda
 * justo sobre él: lo que está más abajo lo tapa el cajón. Un distrito cuyo punto cae entre el borde libre y este
 * borde sigue a la vista, así que conserva su ficha corrida hacia arriba con su guía; antes desaparecía (Ate a 1024).
 */
export function bordeVistoAbajo(alto: number, basesDeControles: readonly (number | null | undefined)[]): number {
  const bases = basesDeControles.filter((b): b is number => typeof b === "number" && Number.isFinite(b) && b > 0);
  if (!bases.length) return alto;
  return Math.min(alto, Math.max(...bases));
}
