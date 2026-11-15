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
