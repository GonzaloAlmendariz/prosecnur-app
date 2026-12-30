// Gráfico sugerido según cuántos públicos y cuántas preguntas compara el espacio (Gonzalo, 2026-12-29: "Solo los
// recomienda y los muestra al analista"). No cambia nada por su cuenta. Módulo puro.

import { cuantasPreguntas, cuantosPublicos } from "../comparacion/publicosDeLaComparacion";
import type { GraficadorRef } from "../../../../api/graficos";

/** Entradas del catálogo (graficador o variante). */
export const APILADAS = "p_barras_multiapiladas";
export const DIFERENCIAS = "p_dumbbell:contraste";
export const CALOR = "p_sintesis_calor";

/** Con más temas que estos, las diferencias entre tres o cuatro públicos ya no se leen y conviene el mapa de calor. */
const TEMAS_CON_PUNTOS = 8;

export type Sugerencia = { publicos: number; preguntas: number | null; entradas: readonly string[] };

export function graficosSugeridos(publicos: number, preguntas: number | null): readonly string[] {
  if (publicos < 2) return [];
  if (preguntas === 1) return [APILADAS];
  if (publicos === 2) return [DIFERENCIAS];
  if (publicos <= 4) return preguntas !== null && preguntas > TEMAS_CON_PUNTOS ? [CALOR] : [DIFERENCIAS];
  return publicos <= 6 ? [CALOR, DIFERENCIAS] : [CALOR];
}

/** La sugerencia para el gráfico de la ranura; `null` si no compara públicos o no trae preguntas. */
export function sugerenciaPara(grafico: GraficadorRef | null): Sugerencia | null {
  const args = grafico?.args ?? {};
  const publicos = cuantosPublicos(args);
  const preguntas = cuantasPreguntas(args);
  if (publicos < 2 || preguntas === 0) return null;
  return { publicos, preguntas, entradas: graficosSugeridos(publicos, preguntas) };
}

export const rotuloSugerencia = ({ publicos, preguntas }: Sugerencia): string =>
  `Sugerido para ${publicos} públicos y ${preguntas === null ? "varias preguntas" : preguntas === 1 ? "1 pregunta" : `${preguntas} preguntas`}`;
