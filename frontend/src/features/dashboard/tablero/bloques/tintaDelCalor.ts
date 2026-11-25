/**
 * La tinta de la cifra sobre una celda del mapa de calor (barrido del 2026-11-25): sale de la luminancia de la propia
 * celda, no de su intensidad, así llega a 4.5 a 1 en cualquier tono, intensidad y tema.
 *
 * - Celda oscura (luminancia bajo el corte): tinta blanca.
 * - Celda clara: tinta oscura, tan oscura como haga falta. Con la celda apenas sobre el corte es negra; desde donde la
 *   tinta del texto ya da el contraste que se busca, queda en la luminancia de esa tinta.
 *
 * La hoja (`bloques.css`, `.tb-calor-celda`) escribe la misma cuenta con color relativo (`color(from … xyz-d65 …)`),
 * donde `y` es la luminancia de la celda; `tintaDelCalor.test.ts` comprueba que las dos llevan las mismas constantes.
 * Archivo puro.
 */

/** Luminancia de la celda bajo la cual la tinta es blanca: entre 0.175 (negro a 4.5) y 0.183 (blanco a 4.5). */
export const CORTE_DE_LUMINANCIA = 0.179;
/** Contraste que busca la tinta oscura: algo sobre 4.5 para no quedar en el límite. */
export const CONTRASTE_BUSCADO = 4.7;
/** Luminancia de la tinta del texto del tablero en el tema claro: la tinta oscura no es más clara que ella. */
export const LUMINANCIA_DEL_TEXTO = 0.0145;

/** Luminancia de la tinta (neutra) que va sobre una celda de luminancia `y` (de 0 a 1). */
export function luminanciaDeLaTinta(y: number): number {
  if (y < CORTE_DE_LUMINANCIA) return 1;
  return Math.min(LUMINANCIA_DEL_TEXTO, Math.max(0, (y + 0.05) / CONTRASTE_BUSCADO - 0.05));
}

/** Contraste (WCAG) entre la celda y su tinta. */
export function contrasteDeLaCelda(y: number): number {
  const t = luminanciaDeLaTinta(y);
  return (Math.max(y, t) + 0.05) / (Math.min(y, t) + 0.05);
}
