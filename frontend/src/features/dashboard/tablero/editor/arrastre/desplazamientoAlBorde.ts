/**
 * El lienzo se desplaza solo cuando un arrastre llega cerca de su borde de arriba o de abajo. Los dos arrastres del
 * editor usan la misma banda y la misma velocidad:
 *
 * - el de un bloque, con el desplazamiento propio de `@dnd-kit` (`AUTODESPLAZAMIENTO_DEL_LIENZO`): el bloque vive dentro
 *   del área que desplaza, así que dnd-kit la encuentra entre sus ancestros;
 * - el de una pregunta de la biblioteca, con `useDesplazamientoAlBorde`: la pregunta sale de otra columna y dnd-kit solo
 *   desplazaría a sus ancestros, nunca al lienzo.
 *
 * La velocidad crece en línea recta desde el comienzo de la banda hasta el borde (como la de dnd-kit), con un tope bajo:
 * el lienzo avanza a ritmo de lectura y no salta.
 */

import type { AutoScrollOptions } from "@dnd-kit/core";
import { useCallback, useEffect, useRef } from "react";

/** Alto de la banda junto al borde, como fracción del alto visible del lienzo. */
export const BANDA_DEL_BORDE = 0.15;
/** Píxeles por milisegundo con el puntero en el borde mismo (unos 900 px por segundo). */
export const VELOCIDAD_MAXIMA = 0.9;
/** Cada cuánto avanza dnd-kit, en milisegundos. */
const INTERVALO_MS = 5;

/**
 * Opciones de `autoScroll` del `DndContext` del lienzo. A lo ancho solo actúa al 100 %, cuando la página es más ancha
 * que el lienzo; al ancho, el área no desplaza en horizontal. Constante: con un objeto nuevo en cada render dnd-kit rehace su intervalo.
 */
export const AUTODESPLAZAMIENTO_DEL_LIENZO = {
  threshold: { x: BANDA_DEL_BORDE, y: BANDA_DEL_BORDE },
  // dnd-kit avanza `acceleration` píxeles por intervalo con el puntero en el borde.
  acceleration: VELOCIDAD_MAXIMA * INTERVALO_MS,
  interval: INTERVALO_MS,
} as const satisfies AutoScrollOptions;

type Caja = { top: number; bottom: number; left: number; right: number };

/**
 * Velocidad del desplazamiento, en píxeles por milisegundo: positiva hacia abajo, negativa hacia arriba, cero fuera de
 * las bandas. Más allá del borde (el puntero salió del lienzo por abajo o por arriba) sigue a tope una banda más; a los
 * lados del lienzo no desplaza.
 */
export function velocidadAlBorde(punto: { x: number; y: number }, caja: Caja): number {
  const alto = caja.bottom - caja.top;
  if (!(alto > 0) || punto.x < caja.left || punto.x > caja.right) return 0;
  const banda = alto * BANDA_DEL_BORDE;
  if (punto.y > caja.bottom + banda || punto.y < caja.top - banda) return 0;
  const abajo = punto.y - (caja.bottom - banda);
  if (abajo > 0) return VELOCIDAD_MAXIMA * Math.min(1, abajo / banda);
  const arriba = caja.top + banda - punto.y;
  if (arriba > 0) return -VELOCIDAD_MAXIMA * Math.min(1, arriba / banda);
  return 0;
}

/**
 * Desplaza el área que devuelve `buscar` mientras el puntero de un arrastre esté en una de sus bandas. `apuntar` recibe el
 * puntero en cada movimiento (`null` al salir o al soltar); `alDesplazar` corre tras cada avance, para que lo que depende
 * de la posición del puntero sobre la página (la guía de dónde caerá) se recalcule aunque el puntero no se mueva.
 */
export function useDesplazamientoAlBorde(buscar: () => HTMLElement | null, alDesplazar: () => void) {
  const punto = useRef<{ x: number; y: number } | null>(null);
  const cuadro = useRef(0);
  const antes = useRef(0);
  const alDesplazarRef = useRef(alDesplazar);
  alDesplazarRef.current = alDesplazar;
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const parar = useCallback(() => {
    punto.current = null;
    if (cuadro.current && typeof cancelAnimationFrame === "function") cancelAnimationFrame(cuadro.current);
    cuadro.current = 0;
  }, []);

  const paso = useCallback((t: number) => {
    cuadro.current = 0;
    const el = buscarRef.current();
    const p = punto.current;
    if (!el || !p) return;
    const v = velocidadAlBorde(p, el.getBoundingClientRect());
    if (v === 0) return;
    // El primer cuadro no tiene uno anterior: avanza lo de un cuadro a 60 Hz. Un cuadro tardío no da un salto.
    const dt = antes.current ? Math.min(t - antes.current, 32) : 16;
    antes.current = t;
    const previo = el.scrollTop;
    el.scrollTop = previo + v * dt;
    if (el.scrollTop !== previo) alDesplazarRef.current();
    cuadro.current = requestAnimationFrame(paso);
  }, []);

  const apuntar = useCallback((siguiente: { x: number; y: number } | null) => {
    punto.current = siguiente;
    if (!siguiente) return parar();
    if (cuadro.current || typeof requestAnimationFrame !== "function") return undefined;
    antes.current = 0;
    cuadro.current = requestAnimationFrame(paso);
    return undefined;
  }, [parar, paso]);

  useEffect(() => parar, [parar]);
  return { apuntar, parar };
}
