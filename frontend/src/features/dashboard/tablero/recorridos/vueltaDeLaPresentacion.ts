/**
 * A dónde vuelve una presentación que empezó en Diseño (auditoría del editor, T8; pendiente de T7). "Presentar" en
 * Diseño abre la presentación de Recorridos (`?panel=presentar`); al terminarla se vuelve a la dirección de Diseño de
 * la que salió, con su página, su bloque y su Vista previa, como "Volver a la escena" vuelve de "Explorar el tablero".
 * Sin vuelta recordada, terminar deja Armar en la escena vista, como siempre.
 *
 * Es estado de la interfaz: si la presentación se cierra por otro camino (el control de modo, otra dirección), la vuelta
 * se olvida y no la hereda la siguiente.
 */

import { create } from "zustand";

export const useVueltaDeLaPresentacion = create<{ volverA: string | null }>(() => ({ volverA: null }));

export function recordarVuelta(direccion: string): void {
  useVueltaDeLaPresentacion.setState({ volverA: direccion });
}

/** La toma y la olvida. */
export function tomarVuelta(): string | null {
  const v = useVueltaDeLaPresentacion.getState().volverA;
  if (v !== null) useVueltaDeLaPresentacion.setState({ volverA: null });
  return v;
}

export function olvidarVuelta(): void {
  if (useVueltaDeLaPresentacion.getState().volverA !== null) useVueltaDeLaPresentacion.setState({ volverA: null });
}
