// Bajo 1100 px de ventana la mesa de Preguntas deja una sola columna (MesaDePestana): el inspector no cabe al
// lado de la lista y, apilado debajo, quedaba fuera de la vista y dentro de un segundo scroll (H4 de la segunda
// pasada). Con ventana angosta el detalle se abre en el lateral del kit al elegir una fila.

import { useSyncExternalStore } from "react";

export const CONSULTA_VENTANA_ANGOSTA = "(max-width: 1099px)";

function suscribir(aviso: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
  const consulta = window.matchMedia(CONSULTA_VENTANA_ANGOSTA);
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
}

const leer = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(CONSULTA_VENTANA_ANGOSTA).matches : false);

export function useVentanaAngosta(): boolean {
  return useSyncExternalStore(suscribir, leer, () => false);
}
