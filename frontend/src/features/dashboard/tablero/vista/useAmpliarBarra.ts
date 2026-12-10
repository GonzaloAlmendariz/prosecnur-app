/**
 * Movimiento de la barra de filtros al ampliarse y reducirse (ítem 15 del checklist del 2026-11-26).
 *
 * Reducida, la barra es una línea; ampliada, una fila por filtro. El cambio de disposición es instantáneo en el
 * diseño, así que se anima con la técnica FLIP: antes del cambio se guarda el alto de la barra y la posición de cada
 * filtro (por layout, `offsetLeft` y `offsetTop`, nunca con `getBoundingClientRect`, que incluye un movimiento en curso);
 * después se mide el estado final sin transiciones, se vuelve a poner cada pieza donde estaba y se la suelta hacia su
 * lugar. Las celdas de las opciones arrancan del estado anterior (`data-arranque`) y se abren o se cierran con su propia
 * transición (`barraFiltros.css`), como el selector de capas de Hojas de ruta.
 *
 * Con movimiento reducido no hace nada: la barra cambia de una vez.
 */

import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

type Foto = { alto: number; piezas: Map<HTMLElement, { x: number; y: number }> };

const DURACION_MS = 460;

function movimientoReducido(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function piezasDe(barra: HTMLElement): Map<HTMLElement, { x: number; y: number }> {
  const out = new Map<HTMLElement, { x: number; y: number }>();
  for (const el of barra.querySelectorAll<HTMLElement>("[data-pieza]")) out.set(el, { x: el.offsetLeft, y: el.offsetTop });
  return out;
}

/** Devuelve `fotografiar`, que se llama justo antes de cambiar `ampliada`. */
export function useAmpliarBarra(barra: RefObject<HTMLElement | null>, ampliada: boolean): () => void {
  const foto = useRef<Foto | null>(null);
  const fotografiar = useCallback(() => {
    const el = barra.current;
    foto.current = el && !movimientoReducido() ? { alto: el.offsetHeight, piezas: piezasDe(el) } : null;
  }, [barra]);

  useLayoutEffect(() => {
    const el = barra.current;
    const antes = foto.current;
    foto.current = null;
    if (!el || !antes) return undefined;
    // Estado final, sin transiciones: su alto y dónde queda cada pieza.
    el.dataset.midiendo = "";
    const alto = el.offsetHeight;
    const despues = piezasDe(el);
    delete el.dataset.midiendo;
    // Las celdas vuelven un instante al estado anterior y desde ahí corren hacia el nuevo.
    el.dataset.arranque = ampliada ? "reducida" : "ampliada";
    el.style.height = `${antes.alto}px`;
    el.style.overflow = "clip";
    const movidas: HTMLElement[] = [];
    for (const [pieza, fin] of despues) {
      const ini = antes.piezas.get(pieza);
      if (!ini || (ini.x === fin.x && ini.y === fin.y)) continue;
      pieza.style.transition = "none";
      pieza.style.transform = `translate(${ini.x - fin.x}px, ${ini.y - fin.y}px)`;
      movidas.push(pieza);
    }
    void el.offsetHeight;
    delete el.dataset.arranque;
    el.style.transition = "height var(--motion-dur-slow) var(--motion-ease-out)";
    el.style.height = `${alto}px`;
    for (const pieza of movidas) {
      pieza.style.transition = "transform var(--motion-dur-slow) var(--motion-ease-out)";
      pieza.style.transform = "";
    }
    const limpiar = () => {
      el.style.removeProperty("height");
      el.style.removeProperty("overflow");
      el.style.removeProperty("transition");
      for (const pieza of movidas) pieza.style.removeProperty("transition");
    };
    const t = window.setTimeout(limpiar, DURACION_MS);
    return () => {
      window.clearTimeout(t);
      limpiar();
    };
  }, [ampliada, barra]);

  return fotografiar;
}
