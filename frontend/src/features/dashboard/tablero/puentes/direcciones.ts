/**
 * Las direcciones que cruzan entre el tablero y sus recorridos (integración sin fusión, 2026-12-17). Todo puente
 * escribe su destino desde aquí: si Recorridos cambia de dirección, cambia en un solo lugar.
 *
 * Archivo puro: lo prueba `direcciones.test.ts`.
 */

import { PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conNivel } from "../../../../lib/navegacion/direccion";

/** El armado de un recorrido o, sin id, la galería de recorridos listos. */
export function direccionDeRecorridos(recorrido: string | null): string {
  return `/tablero${conNivel(conNivel("", "seccion", "recorridos"), "pestana", recorrido ?? PESTANA_RECORRIDO_NUEVO)}`;
}

/**
 * La portada de Recorridos: la sección sin recorrido en la dirección, con un tablero que ya tiene páginas y recorridos
 * y sin presentación abierta. Sin recorridos la sección abre los recorridos listos, como antes.
 */
export function esPortadaDeRecorridos(t: { paginas: readonly unknown[]; recorridos: readonly unknown[] } | null, pestana: string | null | undefined, presentando: boolean): boolean {
  return !!t && !pestana && t.paginas.length > 0 && t.recorridos.length > 0 && !presentando;
}

/** La portada de Recorridos. */
export const DIRECCION_PORTADA_DE_RECORRIDOS = `/tablero${conNivel("", "seccion", "recorridos")}`;
