// El subtítulo de una lámina con varios gráficos, sin interfaz: el lugar que los gráficos le ceden en la hoja.

type ConRect = { rect: { x: number; y: number; w: number; h: number } };

/** Parte del alto de la hoja que ocupa el renglón del subtítulo. */
export const RENGLON_SUBTITULO = 0.045;

/** Lo que baja el borde inferior: hay aire hasta el pie, y con menos alto el dibujo pasaría a su versión breve. */
const AIRE_AL_PIE = 0.03;

/** Baja los gráficos; con varias filas, solo la primera cede su alto y las demás quedan donde estaban. */
export function conSubtitulo<T extends ConRect>(ranuras: readonly T[]): T[] {
  const arriba = Math.min(...ranuras.map((r) => r.rect.y));
  const primera = (r: T) => r.rect.y <= arriba + 0.001;
  const aire = ranuras.every(primera) ? AIRE_AL_PIE : 0;
  return ranuras.map((r) => (primera(r) ? { ...r, rect: { ...r.rect, y: r.rect.y + RENGLON_SUBTITULO, h: r.rect.h - RENGLON_SUBTITULO + aire } } : r));
}
