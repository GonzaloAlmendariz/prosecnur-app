import { useSyncExternalStore } from "react";

/** Alto con que la Decisión ya no enseña los tratamientos y el motivo a la vez (1280x720 y 1024x600). */
const CONSULTA = "(max-height: 760px)";

function suscribir(avisar: () => void): () => void {
  const consulta = window.matchMedia?.(CONSULTA);
  consulta?.addEventListener?.("change", avisar);
  return () => consulta?.removeEventListener?.("change", avisar);
}

/** La ventana es baja: el motivo pasa del pie al cuerpo de la Decisión y el pie dice el tratamiento elegido. */
export function useVentanaBaja(): boolean {
  return useSyncExternalStore(suscribir, () => window.matchMedia?.(CONSULTA)?.matches ?? false, () => false);
}
