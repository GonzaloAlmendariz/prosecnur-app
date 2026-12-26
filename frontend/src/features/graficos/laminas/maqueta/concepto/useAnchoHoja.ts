// El ancho de la hoja en unidades de dibujo. A 780 px o más la maqueta se dibuja en 780 unidades y crece con la hoja; por
// debajo, una unidad es un píxel: la letra se queda en 13 px y el dibujo muestra menos, no más chico.

import { useCallback, useRef, useState } from "react";

export const ANCHO_BASE = 780;
const ANCHO_MINIMO = 360;

/** En pasos de 20 px: arrastrar el borde de un panel no rehace el dibujo a cada píxel. */
export function unidadesDeHoja(px: number): number {
  if (!Number.isFinite(px) || px <= 0) return ANCHO_BASE;
  return Math.min(ANCHO_BASE, Math.max(ANCHO_MINIMO, Math.round(px / 20) * 20));
}

export function useAnchoHoja(): { refHoja: (el: HTMLElement | null) => void; unidades: number } {
  const [unidades, setUnidades] = useState(ANCHO_BASE);
  const observador = useRef<ResizeObserver | null>(null);
  const refHoja = useCallback((el: HTMLElement | null) => {
    observador.current?.disconnect();
    observador.current = null;
    if (!el) return;
    setUnidades(unidadesDeHoja(el.clientWidth));
    if (typeof ResizeObserver === "undefined") return;
    observador.current = new ResizeObserver(() => setUnidades(unidadesDeHoja(el.clientWidth)));
    observador.current.observe(el);
  }, []);
  return { refHoja, unidades };
}
