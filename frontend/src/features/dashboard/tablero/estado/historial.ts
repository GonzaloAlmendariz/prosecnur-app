/**
 * Historial de deshacer del editor del tablero (plan de construcción, sección 3.5:
 * 80 pasos). Guarda documentos enteros: son inmutables, así que un paso comparte con
 * el siguiente todo lo que no cambió y no hace falta copiarlos.
 *
 * Puro y sin React: lo prueba `historial.test.ts`. Lo usa `useTableroStore`.
 */

export const PASOS_DE_HISTORIAL = 80;

export type Historial<T> = {
  /** Estados anteriores, el más reciente al final. */
  readonly atras: readonly T[];
  /** Estados deshechos, el más reciente al final. */
  readonly adelante: readonly T[];
};

export function historialVacio<T>(): Historial<T> {
  return { atras: [], adelante: [] };
}

/** Antes de un cambio: el estado actual pasa a ser un paso atrás y lo deshecho se descarta. */
export function registrar<T>(h: Historial<T>, actual: T, tope: number = PASOS_DE_HISTORIAL): Historial<T> {
  const atras = [...h.atras, actual];
  return { atras: atras.length > tope ? atras.slice(atras.length - tope) : atras, adelante: [] };
}

/** Vuelve un paso. `null` si no hay a dónde volver. */
export function deshacer<T>(h: Historial<T>, actual: T): { historial: Historial<T>; estado: T } | null {
  if (!h.atras.length) return null;
  const estado = h.atras[h.atras.length - 1];
  return { historial: { atras: h.atras.slice(0, -1), adelante: [...h.adelante, actual] }, estado };
}

/** Rehace lo último deshecho. `null` si no hay nada. */
export function rehacer<T>(h: Historial<T>, actual: T): { historial: Historial<T>; estado: T } | null {
  if (!h.adelante.length) return null;
  const estado = h.adelante[h.adelante.length - 1];
  return { historial: { atras: [...h.atras, actual], adelante: h.adelante.slice(0, -1) }, estado };
}
