/**
 * Ajuste del ranking a su caja (`RankingDeOrden.tsx`): si las filas no caben en el alto del bloque, el ranking se
 * compacta en vez de cortar las últimas opciones. Primero "justo" (barras más bajas, menos aire entre filas, rótulos en
 * una línea); si aún no cabe, "apretado" (las cifras chicas que salían fuera de su tramo con una guía se quedan en el
 * detalle al pasar). Vuelve a empezar cuando la caja cambia de tamaño.
 */

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

export type AjusteDeOrden = "holgado" | "justo" | "apretado";
const NIVELES: readonly AjusteDeOrden[] = ["holgado", "justo", "apretado"];

/** ¿El contenido del cuerpo pasa de su alto? Un par de píxeles de redondeo no cuentan. */
export function desborda(cuerpo: { scrollHeight: number; clientHeight: number }): boolean {
  return cuerpo.scrollHeight > cuerpo.clientHeight + 2;
}

export function useAjusteDeOrden(lista: RefObject<HTMLElement | null>, firma: string): AjusteDeOrden {
  const [nivel, setNivel] = useState(0);
  const caja = useRef("");
  const ultimaFirma = useRef(firma);
  if (ultimaFirma.current !== firma) {
    ultimaFirma.current = firma;
    if (nivel !== 0) setNivel(0);
  }
  useLayoutEffect(() => {
    const cuerpo = lista.current?.closest<HTMLElement>(".tb-bloque-cuerpo");
    if (!cuerpo) return;
    if (nivel < NIVELES.length - 1 && desborda(cuerpo)) setNivel(nivel + 1);
  });
  useLayoutEffect(() => {
    const cuerpo = lista.current?.closest<HTMLElement>(".tb-bloque-cuerpo");
    if (!cuerpo || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => {
      const medida = `${cuerpo.clientWidth}x${cuerpo.clientHeight}`;
      if (caja.current && caja.current !== medida) setNivel(0);
      caja.current = medida;
    });
    obs.observe(cuerpo);
    return () => obs.disconnect();
  }, [lista]);
  return NIVELES[nivel];
}
