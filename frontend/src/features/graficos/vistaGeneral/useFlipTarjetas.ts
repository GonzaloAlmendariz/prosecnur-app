// FLIP de las tarjetas al reordenar (F6.3). Antes de pintar el orden nuevo se recuerda dónde estaba cada tarjeta; tras
// pintarlo, cada una parte de su sitio viejo y llega al nuevo en 220 ms con la curva de salida de la casa (arrastre/movimientoArrastre.ts). Sólo
// `transform`: no hay reflujo. Con `prefers-reduced-motion` no hay recorrido: la tarjeta movida aparece con un fundido
// corto en su sitio nuevo (el desplazamiento de la página no se toca).
// I8 del rediseño (2026-10-14): la que el usuario movió (la elegida o la que tiene el foco) destella al llegar: así se ve
// dónde quedó. Las vecinas que sólo se corren no destellan, para no llenar de ruido el clasificador. Una tarjeta NUEVA
// (agregada o duplicada) no se anima aquí: entra con el gesto común de lo recién agregado (useLaminasRecienAgregadas).
// G6 (2026-11-19): durante el arrastre las vecinas de la marca se apartan con transform (hacerSitio.ts). Para que al
// soltar ninguna salte, el "antes" se toma en el instante de soltar (`recordar`) con lo que cada tarjeta se ve, y el
// "después" es su sitio de layout, sin la traslación que tenga en curso: el recorrido parte de donde estaba a la vista.

import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  CURVA_ASENTAR, DURACION_ASENTAR_MS, DURACION_DESTELLO_MS, DURACION_DESTELLO_REDUCIDO_MS, DURACION_FUNDIDO_REDUCIDO_MS,
  movimientoReducido,
} from "../arrastre/movimientoArrastre";
import { desplazamientosFlip, type Punto } from "./flip";
import { traslacionDeTransform } from "./hacerSitio";

const SELECTOR = "[data-vg-tarjeta]";

/** Dónde se ve cada tarjeta o, con `enLayout`, dónde queda su sitio sin la traslación que tenga en curso. */
function medir(raiz: HTMLElement, enLayout = false): Map<string, Punto> {
  const m = new Map<string, Punto>();
  raiz.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
    const id = el.dataset.vgTarjeta;
    if (!id) return;
    const r = el.getBoundingClientRect();
    const t = enLayout ? traslacionDeTransform(getComputedStyle(el).transform) : { x: 0, y: 0 };
    m.set(id, { x: r.left - t.x, y: r.top - t.y });
  });
  return m;
}

/**
 * `orden` cambia cuando el plan se reordena; con cualquier otro render no se anima nada. Devuelve `recordar`, que toma
 * el "antes" en este instante: se llama al soltar un arrastre, con las vecinas todavía apartadas.
 */
export function useFlipTarjetas(raiz: RefObject<HTMLElement | null>, orden: string): { recordar: () => void } {
  const previas = useRef<Map<string, Punto> | null>(null);
  const ordenPrevio = useRef(orden);

  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const cambio = ordenPrevio.current !== orden;
    const ahora = medir(el, cambio);
    const antes = previas.current;
    ordenPrevio.current = orden;
    previas.current = ahora;
    if (!antes || !cambio || typeof el.animate !== "function") return;
    const reducido = movimientoReducido();
    const acento = getComputedStyle(el).getPropertyValue("--module-accent").trim() || "currentColor";
    const destello = (tarjeta: HTMLElement) => tarjeta.animate(
      [{ boxShadow: `0 0 0 3px ${acento}` }, { boxShadow: `0 0 0 3px ${acento}`, offset: 0.35 }, { boxShadow: "0 0 0 0 transparent" }],
      { duration: reducido ? DURACION_DESTELLO_REDUCIDO_MS : DURACION_DESTELLO_MS, easing: "ease-out" },
    );
    const porId = (id: string) => el.querySelector<HTMLElement>(`${SELECTOR}[data-vg-tarjeta="${CSS.escape(id)}"]`);
    for (const { id, dx, dy } of desplazamientosFlip(antes, ahora)) {
      const tarjeta = porId(id);
      if (!tarjeta || typeof tarjeta.animate !== "function") continue;
      if (tarjeta.classList.contains("is-seleccionada") || tarjeta === document.activeElement) destello(tarjeta);
      if (reducido) {
        tarjeta.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: DURACION_FUNDIDO_REDUCIDO_MS, easing: "linear" });
      } else {
        tarjeta.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
          { duration: DURACION_ASENTAR_MS, easing: CURVA_ASENTAR },
        );
      }
    }
  });

  // Tras desplazar o redimensionar, la medida guardada ya no vale como "antes": se rehace en el próximo render.
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const olvidar = () => { if (raiz.current) previas.current = medir(raiz.current); };
    el.addEventListener("scroll", olvidar, { passive: true });
    window.addEventListener("resize", olvidar);
    return () => { el.removeEventListener("scroll", olvidar); window.removeEventListener("resize", olvidar); };
  }, [raiz]);

  const recordar = useRef(() => { if (raiz.current) previas.current = medir(raiz.current); });
  return { recordar: recordar.current };
}
