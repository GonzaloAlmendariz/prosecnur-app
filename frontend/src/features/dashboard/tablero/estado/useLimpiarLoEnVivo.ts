/**
 * Cada presentación empieza limpia: lo hecho en vivo (los hilos de pasos de cada escena) se olvida al terminar. Explorar el
 * tablero y volver no lo olvida: la sección se desmonta mientras se explora y vuelve a montarse ya presentando, en el mismo
 * paso. Volver a Recorridos por otro camino también empieza limpio; otro proyecto u otra sesión los olvida el propio store.
 */

import { useEffect } from "react";

import { useVivoStore } from "./useVivoStore";

export function useLimpiarLoEnVivo(presentando: boolean): void {
  useEffect(() => {
    if (!presentando) useVivoStore.getState().reiniciar();
  }, [presentando]);
}
