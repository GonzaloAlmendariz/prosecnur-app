// Entrada escalonada del asistente de Dimensiones. Solo las primeras filas de una lista
// escalonan (30 ms por orden, hasta 90 ms, el techo de movimiento.contract.test.ts); las demás
// aparecen sin animación. Antes cada fila esperaba `i * 40ms` desde opacidad 0 y, con 65 listas,
// el final del paso 2 quedaba en blanco casi tres segundos. La animación vive en dimensiones.css
// (`.dimensiones-entra[data-orden]`), parte de opacidad 0.5 y el movimiento reducido la quita.

export const FILAS_ESCALONADAS = 4;

/** El orden de entrada de la fila `i`, o `undefined` si entra sin animación. */
export function ordenDeEntrada(i: number): number | undefined {
  return i >= 0 && i < FILAS_ESCALONADAS ? i : undefined;
}
