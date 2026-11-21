/**
 * Agrupaciones que R ya sumó (`resultado.grupos`, etapa E3): "Otros", uniones
 * de opciones y extremos favorable y desfavorable. Aquí solo se decide dónde
 * se dibujan; ninguna cifra se suma en el navegador.
 *
 * - "Otros" (`_otros`) ocupa el lugar de las opciones que reúne: esas filas no
 *   se repiten y "Otros" va al final de las opciones.
 * - Las demás agrupaciones (extremos, uniones) se muestran aparte, debajo de
 *   las opciones, como resumen: sus opciones siguen a la vista.
 *
 * Archivo puro: sin React.
 */

import type { Celda, Resultado } from "../modelo/tipos";

export const ID_OTROS = "_otros";

export type FilasConGrupos = {
  /** Opciones a dibujar, con "Otros" en lugar de las que reúne. */
  opciones: Celda[];
  /** Agrupaciones de resumen (extremos, uniones), en el orden de R. */
  resumen: Celda[];
};

export function filasConGrupos(r: Resultado): FilasConGrupos {
  const otros = r.grupos.find((g) => g.codigo === ID_OTROS);
  const reunidos = new Set(otros?.codigos ?? []);
  const opciones = r.celdas.filter((c) => !(c.codigo !== null && reunidos.has(c.codigo)));
  return {
    opciones: otros ? [...opciones, otros] : opciones,
    resumen: r.grupos.filter((g) => g.codigo !== ID_OTROS),
  };
}

/** ¿La celda es una agrupación? */
export function esGrupo(c: Celda): boolean {
  return c.codigos !== undefined;
}
