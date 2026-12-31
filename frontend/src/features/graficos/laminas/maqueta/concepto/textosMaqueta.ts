// Textos que la maqueta toma de la lámina o dice en lugar de las cifras.

import type { DibujoMaqueta } from "../../../../../api/graficosMaqueta";

/** El subtítulo escrito de la lámina. Un campo vacío puede llegar del proyecto como `{}`: no es texto. */
export function subtituloDeLamina(payload: unknown): string | null {
  const crudo = (payload as Record<string, unknown> | null | undefined)?.subtitulo;
  return (typeof crudo === "string" && crudo.trim()) || null;
}

/**
 * La línea sobre un gráfico que va solo: el subtítulo escrito, el que pone el propio gráfico o, si la lámina la escribe, su
 * pregunta. Sin título escrito la pregunta también va: el motor la usa de título.
 */
export function lineaDelGrafico(p: { subtitulo: string | null; dibujo: DibujoMaqueta | null; pregunta: string | null; conTitulo: boolean }): string | null {
  const { subtitulo, dibujo, pregunta, conTitulo } = p;
  if (subtitulo) return subtitulo;
  return dibujo?.subtitulo ?? (!conTitulo || !dibujo || dibujo.conPregunta ? pregunta : null);
}

/** ¿El motor ya dibujó la columna de Top Two Box en toda escala que la admite? Entonces no falta elegir sus respuestas. */
export function dibujaLaCaja(dibujo: DibujoMaqueta | null | undefined): boolean {
  const partes = !dibujo ? [] : dibujo.forma === "partes" ? dibujo.partes.map((p) => p.dibujo) : [dibujo];
  const escalas = partes.flatMap((d) => (d.forma === "escala" && !d.parcial && d.categorias.length >= 3 ? [d] : []));
  return escalas.length > 0 && escalas.every((d) => d.filas.some((f) => f.caja !== null));
}

/** Por qué la lámina no sigue la disposición elegida para las barras. */
export function avisoDeDisposicion(dibujo: DibujoMaqueta | null | undefined): string[] {
  return dibujo && "aviso" in dibujo && dibujo.aviso ? [dibujo.aviso] : [];
}

/** Por qué la ficha no trae cifras, cuando la causa no está ya a la vista. `falta`: el dato que aún no se eligió. */
export function avisoSinCifras(dibujo: DibujoMaqueta | null | undefined, faltaPregunta: boolean, falta: string | null = null): string[] {
  if (!dibujo || faltaPregunta) return [];
  if (dibujo.forma === "sin_datos") return [falta ?? "Sin respuestas para graficar"];
  return dibujo.forma === "error" ? ["No se pudieron calcular las cifras"] : [];
}
