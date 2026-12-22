// Textos que la maqueta toma de la lámina o dice en lugar de las cifras.

import type { DibujoMaqueta } from "../../../../../api/graficosMaqueta";

/** El subtítulo escrito de la lámina. Un campo vacío puede llegar del proyecto como `{}`: no es texto. */
export function subtituloDeLamina(payload: unknown): string | null {
  const crudo = (payload as Record<string, unknown> | null | undefined)?.subtitulo;
  return (typeof crudo === "string" && crudo.trim()) || null;
}

/** Por qué la ficha no trae cifras, cuando la causa no está ya a la vista. */
export function avisoSinCifras(dibujo: DibujoMaqueta | null | undefined, faltaPregunta: boolean): string[] {
  if (!dibujo || faltaPregunta) return [];
  if (dibujo.forma === "sin_datos") return ["Sin respuestas para graficar"];
  return dibujo.forma === "error" ? ["No se pudieron calcular las cifras"] : [];
}
