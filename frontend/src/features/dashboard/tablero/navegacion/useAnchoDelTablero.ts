import { useEffect, useState } from "react";

import type { ColumnasDeRejilla } from "../modelo/contratoVista";

/** Ancho desde el que la rejilla pasa de 12 a 6 columnas, y de 6 a 1. */
export const ANCHO_TABLETA = 1100;
export const ANCHO_TELEFONO = 640;

export function columnasPara(ancho: number): ColumnasDeRejilla {
  if (ancho < ANCHO_TELEFONO) return 1;
  if (ancho < ANCHO_TABLETA) return 6;
  return 12;
}

function medir(): { columnas: ColumnasDeRejilla; movimientoReducido: boolean } {
  if (typeof window === "undefined") return { columnas: 12, movimientoReducido: false };
  return {
    columnas: columnasPara(window.innerWidth),
    movimientoReducido: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  };
}

/**
 * Columnas de la rejilla según el ancho de la ventana (12, 6 o 1; ADR 0151 §1) y la
 * preferencia de movimiento reducido. `PaginaRender` las recibe por props y no mira
 * la ventana: así el visor decide lo suyo con la misma regla.
 */
export function useAnchoDelTablero(): { columnas: ColumnasDeRejilla; movimientoReducido: boolean } {
  const [estado, setEstado] = useState(medir);
  useEffect(() => {
    const actualizar = () => setEstado(medir());
    window.addEventListener("resize", actualizar);
    const consulta = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    consulta?.addEventListener?.("change", actualizar);
    return () => {
      window.removeEventListener("resize", actualizar);
      consulta?.removeEventListener?.("change", actualizar);
    };
  }, []);
  return estado;
}
