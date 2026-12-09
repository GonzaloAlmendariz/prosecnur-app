/**
 * Lo que quien presenta deja puesto en la sala y se recuerda en este navegador: la narración bajo la escena. Si el
 * navegador no deja guardar (modo privado, archivo abierto desde el disco), vale hasta cerrar.
 *
 * Sin store, sin `src/lib`, `src/api` ni `src/components`: lo usan la app y el tablero publicado.
 */

import { useCallback, useState } from "react";

export const CLAVE_DE_LA_NARRACION = "prosecnur.presentar.narracion";

/** El puntero de la sala: apagado, un punto que sigue al cursor o un reflector que oscurece el resto. */
export type PunteroDeSala = "apagado" | "laser" | "reflector";

export const NOMBRE_DEL_PUNTERO: Readonly<Record<PunteroDeSala, string>> = { apagado: "Puntero apagado", laser: "Puntero láser", reflector: "Reflector" };

/** L pasa del láser al reflector y lo apaga. */
export function punteroSiguiente(p: PunteroDeSala): PunteroDeSala {
  return p === "apagado" ? "laser" : p === "laser" ? "reflector" : "apagado";
}

export function narracionGuardada(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_DE_LA_NARRACION) === "si";
  } catch {
    return false;
  }
}

export function useNarracionDeSala(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState<boolean>(narracionGuardada);
  const poner = useCallback((x: boolean) => {
    setV(x);
    try {
      window.localStorage.setItem(CLAVE_DE_LA_NARRACION, x ? "si" : "no");
    } catch {
      // Sin almacenamiento: la elección vale hasta cerrar.
    }
  }, []);
  return [v, poner];
}
