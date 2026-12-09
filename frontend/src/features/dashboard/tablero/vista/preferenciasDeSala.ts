/**
 * El puntero de la sala de Presentar: vale mientras dure la sala.
 *
 * Sin store, sin `src/lib`, `src/api` ni `src/components`: lo usan la app y el tablero publicado.
 */

/** El puntero de la sala: apagado, un punto que sigue al cursor o un reflector que oscurece el resto. */
export type PunteroDeSala = "apagado" | "laser" | "reflector";

export const NOMBRE_DEL_PUNTERO: Readonly<Record<PunteroDeSala, string>> = { apagado: "Puntero apagado", laser: "Puntero láser", reflector: "Reflector" };

/** L pasa del láser al reflector y lo apaga. */
export function punteroSiguiente(p: PunteroDeSala): PunteroDeSala {
  return p === "apagado" ? "laser" : p === "laser" ? "reflector" : "apagado";
}
