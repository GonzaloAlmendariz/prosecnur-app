/**
 * Mismo encuadre con otro estado (otro filtro): la barra va del valor anterior al nuevo en su propia transición
 * (`bloques/animacion/animacion.css`, `--motion-dur-slow`), y la cifra escrita al lado cambia en el mismo instante en
 * que llegan las cifras nuevas. Para que nunca se vea una etiqueta nueva junto a una barra vieja, la cifra que cambia
 * se oculta mientras la barra viaja y aparece al llegar (escena 8 a 9 de la revisión del 2026-11-23).
 *
 * Solo mira cambios de texto en su sitio (la misma cifra con otro valor): un bloque que entra o se vuelve a dibujar
 * entero no espera. Con el movimiento reducido no hace nada: barra y cifra cambian juntas, sin movimiento.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, type RefObject } from "react";

/** Cifras escritas junto a una marca que se anima. */
export const CIFRAS_QUE_ESPERAN = ".tb-barra-valor, .tb-agrupada-fila small, .tb-dona-ley b, .tb-tramo-cifra, .tb-escala-total, .tb-calor-celda";

/** Lo que tarda la barra en llegar (`--motion-dur-slow`) más un respiro. */
export const ESPERA_DE_LA_CIFRA_MS = 480;

/** Oculta la cifra mientras la barra viaja y la muestra al llegar. */
export function esperarALaBarra(el: Element): void {
  if (!(el instanceof HTMLElement) || typeof el.animate !== "function") return;
  el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: ESPERA_DE_LA_CIFRA_MS, easing: "linear" });
}

/** Las cifras de `mutaciones` que cambiaron de texto en su sitio. */
export function cifrasQueCambiaron(mutaciones: readonly MutationRecord[]): Element[] {
  const out = new Set<Element>();
  for (const m of mutaciones) {
    const nodo = m.type === "characterData" ? m.target.parentElement : m.target instanceof Element ? m.target : null;
    const cifra = nodo?.closest(CIFRAS_QUE_ESPERAN);
    if (cifra && (m.type === "characterData" || cifra === nodo)) out.add(cifra);
  }
  return [...out];
}

export function useCifrasQueEsperan(raiz: RefObject<HTMLElement | null>, activo: boolean): void {
  useEffect(() => {
    const el = raiz.current;
    if (!el || !activo || typeof MutationObserver === "undefined") return undefined;
    const obs = new MutationObserver((ms) => cifrasQueCambiaron(ms).forEach(esperarALaBarra));
    obs.observe(el, { subtree: true, characterData: true, childList: true });
    return () => obs.disconnect();
  }, [raiz, activo]);
}
