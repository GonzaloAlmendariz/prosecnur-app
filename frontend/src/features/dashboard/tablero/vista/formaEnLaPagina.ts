/**
 * La forma de un gráfico comparado en la página del lector. La regla (`escenas/formaComparada.ts`) decide con el alto de
 * una lámina, que no crece. En la página la fila sí crece con su gráfico (`filasComparadas.ts`): si la regla se queda sin
 * forma, se prueba con alto libre una fila por grupo y, si la pregunta no lo admite, las barras o los puntos.
 *
 * Archivo puro: lo prueba `formaEnLaPagina.test.ts`.
 */
import { esDibujadaEn, verComo, type FormaComparada, type FormaDibujada } from "../escenas/formaComparada";

const CON_ALTO_LIBRE: readonly FormaDibujada[] = ["apiladas", "puntos", "pegadas"];
/** Alto que no limita ninguna forma. */
const ALTO_LIBRE = 100_000;

export function formaEnLaPagina(propia: FormaComparada): FormaComparada {
  if (propia.forma !== null) return propia;
  const contexto = { ...propia.contexto, h: ALTO_LIBRE };
  const posibles = new Set(verComo(contexto).filter((x) => !x.causa).map((x) => x.forma));
  const forma = CON_ALTO_LIBRE.find((f) => posibles.has(f) && esDibujadaEn(f, contexto.tipo));
  return forma ? { ...propia, forma, dibujo: forma, enLaApp: true, motivo: null } : propia;
}

/** La nota de un gráfico que se queda con las cifras del total mientras los demás se comparan. */
export const notaDelTotal = (motivo: string | null): string => `Se muestra el total. ${motivo ?? "Este gráfico no se compara."}`;
