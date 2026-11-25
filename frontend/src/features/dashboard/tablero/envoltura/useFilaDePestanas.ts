/**
 * Comportamiento común de una fila de pestañas que desplaza: si hay más pestañas de las que caben y que la activa
 * quede siempre a la vista. Lo usan Diseño, Vista previa, el tablero publicado y Recorridos.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

/** Verdadero cuando la lista tiene más contenido del que cabe a lo ancho. */
export function useDesborde(lista: RefObject<HTMLElement | null>, dependencia: unknown): boolean {
  const [desborda, setDesborda] = useState(false);
  useLayoutEffect(() => {
    const el = lista.current;
    if (!el) return;
    const medir = () => setDesborda(el.scrollWidth > el.clientWidth + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [lista, dependencia]);
  return desborda;
}

/** Lleva la pestaña activa a la vista dentro de la lista, sin mover ningún otro contenedor. */
export function useActivaALaVista(lista: RefObject<HTMLElement | null>, activa: string, selector: string): void {
  useEffect(() => {
    const el = lista.current;
    const pestana = el?.querySelector<HTMLElement>(selector);
    if (!el || !pestana) return;
    const izquierda = pestana.offsetLeft;
    const derecha = izquierda + pestana.offsetWidth;
    if (izquierda < el.scrollLeft) el.scrollLeft = Math.max(0, izquierda - 8);
    else if (derecha > el.scrollLeft + el.clientWidth) el.scrollLeft = derecha - el.clientWidth + 8;
  }, [lista, activa, selector]);
}
