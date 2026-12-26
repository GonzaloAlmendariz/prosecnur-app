/**
 * ¿Una escala empieza por el polo favorable? "1 = Muy satisfecho" ... "5 = Muy insatisfecho" está codificada al revés
 * de la rampa de partida, que va del polo desfavorable al favorable. El polo se lee en los rótulos de los extremos, no en
 * el número del código. Lo usan los colores de partida de cada lista
 * (`modelo/paletas.ts`): sin esto, en una base sin colores guardados "Muy satisfecho" salía en el tono del polo
 * desfavorable.
 *
 * Puro: sin React.
 */

const comparable = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Rótulos de un extremo favorable o desfavorable. */
const POLO_POSITIVO = /^(muy (satisfech|de acuerdo|buen|important|relevante|probable|alt|frecuente)|totalmente (de acuerdo|satisfech)|completamente (de acuerdo|satisfech)|excelente|siempre)/;
const POLO_NEGATIVO = /^(muy (insatisfech|en desacuerdo|mal|poco|baj)|totalmente (en desacuerdo|insatisfech)|completamente (en desacuerdo|insatisfech)|pesim|nada|nunca)/;

/** Los rótulos, en el orden de la escala, van del polo favorable al desfavorable. */
export function empiezaPorElPoloPositivo(etiquetas: readonly (string | null | undefined)[]): boolean {
  if (etiquetas.length < 2) return false;
  const primero = comparable(etiquetas[0] ?? "");
  const ultimo = comparable(etiquetas[etiquetas.length - 1] ?? "");
  return POLO_POSITIVO.test(primero) && POLO_NEGATIVO.test(ultimo);
}
