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

/**
 * ¿El ranking no se compacta por su cuenta? Cuando su cuerpo crece con el contenido (una columna, comparado) no hace
 * falta, y en una escena la escala y los escalones de la escena (`escenas/ajuste.ts`) ya lo ajustan: compactar a la
 * vez dejaba el ranking apretado y chico, con media lámina vacía debajo.
 */
function noSeCompacta(cuerpo: HTMLElement): boolean {
  if (cuerpo.closest(".tb-esc-bloque, .tb-partida-copia")) return true;
  return typeof getComputedStyle === "function" && getComputedStyle(cuerpo).overflowY === "visible";
}

/**
 * ¿El ranking vive en una celda de filas fijas (lienzo, Vista previa, visor) y no en pantalla completa? Ahí las opciones
 * que no caben salen enteras con "y N más" (`BarrasEnLaCelda.ts`) y el ajuste salta "justo": sus rótulos a una línea
 * quedaban con puntos suspensivos y las cifras de los tramos chicos, sin aire, se montaban en la fila de abajo
 * (revisión del tablero de DCI, 2026-12-19). En la celda los rótulos siguen en dos líneas (`rankingDeOrden.css`).
 */
function enSuCelda(cuerpo: HTMLElement): boolean {
  const celda = cuerpo.closest(".tablero-celda-contenido, .tb-celda");
  return celda !== null && (typeof document === "undefined" || document.fullscreenElement !== celda);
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
    // En la celda el cuerpo no se desplaza (el marco recorta y salen filas enteras), así que no cuenta como uno que crece.
    const celda = enSuCelda(cuerpo);
    if (!celda && noSeCompacta(cuerpo)) {
      if (nivel !== 0) setNivel(0);
      return;
    }
    // En la celda, unas filas fuera (`data-quedan`) también cuentan como que no cabe: se aprieta antes de dejarlas fuera.
    const noCabe = desborda(cuerpo) || (celda && Number(cuerpo.dataset.quedan ?? 0) > 0);
    if (nivel < NIVELES.length - 1 && noCabe) setNivel(celda ? NIVELES.length - 1 : nivel + 1);
  });
  useLayoutEffect(() => {
    const cuerpo = lista.current?.closest<HTMLElement>(".tb-bloque-cuerpo");
    if (!cuerpo || typeof ResizeObserver === "undefined") return;
    // Vuelve a empezar si la caja se ensancha o crece; no cuando se achica, que es lo que el propio ajuste ya mide.
    const obs = new ResizeObserver(() => {
      const [w, h] = caja.current ? caja.current.split("x").map(Number) : [0, 0];
      if (caja.current && (cuerpo.clientWidth !== w || cuerpo.clientHeight > h + 2)) setNivel(0);
      caja.current = `${cuerpo.clientWidth}x${cuerpo.clientHeight}`;
    });
    obs.observe(cuerpo);
    return () => obs.disconnect();
  }, [lista]);
  return NIVELES[nivel];
}
