/**
 * Marco de selección (prototipo, `marco`): arrastrar sobre el fondo del lienzo
 * selecciona los bloques que toca. Con Mayús o Cmd o Ctrl suma a lo que ya estaba
 * elegido. Un clic en el fondo, sin arrastrar, suelta la selección.
 *
 * `useMarcoSeleccion` pone el gesto en el área del lienzo; `MarcoSeleccion` es el
 * rectángulo. Los bloques se miden por layout (`offsetLeft`, `offsetTop`) al tocar.
 *
 * El rectángulo se mueve escribiendo su estilo, sin pasar por React: cada movimiento del
 * puntero volvía a pintar el lienzo entero. La selección solo se escribe cuando cambia.
 *
 * La página se ve a escala: el puntero llega en píxeles de pantalla y se pasa a los de
 * la página dividiendo por la escala, así el marco y los bloques se comparan en lo mismo.
 */

import { useRef, type PointerEvent as EventoDePuntero, type RefObject } from "react";

import { conModificador } from "../../../../lib/teclado";
import { rectEntre, seTocan, type Rect } from "./geometriaLienzo";

/** Recorrido mínimo para que el gesto sea un marco y no un clic. */
const UMBRAL_PX = 6;

type Opciones = {
  rejilla: RefObject<HTMLElement | null>;
  /** Rectángulo de cada bloque en la rejilla, medido por layout. */
  rects: () => ReadonlyArray<{ id: string; rect: Rect }>;
  /** Escala con que se ve la página (pantalla = página × escala). */
  escala: () => number;
  seleccion: () => readonly string[];
  alSeleccionar: (ids: string[]) => void;
  /** Clic en el fondo: suelta la selección. */
  alSoltarSeleccion: () => void;
};

export function useMarcoSeleccion({ rejilla, rects, escala, seleccion, alSeleccionar, alSoltarSeleccion }: Opciones) {
  const nodo = useRef<HTMLDivElement>(null);
  const gesto = useRef<{ x0: number; y0: number; base: string[]; activo: boolean; origen: DOMRect; escala: number; elegidos: string } | null>(null);

  const dibujar = (r: Rect | null) => {
    const el = nodo.current;
    if (!el) return;
    el.hidden = r === null;
    if (!r) return;
    el.style.transform = `translate(${r.left}px, ${r.top}px)`;
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
  };

  const punto = (e: { clientX: number; clientY: number }, origen: DOMRect, s: number) => ({ x: (e.clientX - origen.left) / s, y: (e.clientY - origen.top) / s });

  const onPointerDown = (e: EventoDePuntero<HTMLElement>) => {
    if (e.button !== 0 || !rejilla.current) return;
    // Solo el fondo: un bloque, un asa o un control tienen su propio gesto.
    if (e.target instanceof Element && e.target.closest(".tablero-celda, button, input, a, [role='menu']")) return;
    const origen = rejilla.current.getBoundingClientRect();
    const sumar = e.shiftKey || conModificador(e);
    // Sin esto el gesto selecciona el texto de la página (barra, bloques) mientras se dibuja el marco.
    e.preventDefault();
    gesto.current = { x0: e.clientX, y0: e.clientY, base: sumar ? [...seleccion()] : [], activo: false, origen, escala: escala() || 1, elegidos: seleccion().join("|") };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: EventoDePuntero<HTMLElement>) => {
    const g = gesto.current;
    if (!g) return;
    if (!g.activo && Math.abs(e.clientX - g.x0) + Math.abs(e.clientY - g.y0) < UMBRAL_PX) return;
    g.activo = true;
    const r = rectEntre(punto({ clientX: g.x0, clientY: g.y0 }, g.origen, g.escala), punto(e, g.origen, g.escala));
    dibujar(r);
    const tocados = rects().filter((b) => seTocan(r, b.rect)).map((b) => b.id);
    const ids = [...new Set([...g.base, ...tocados])];
    const elegidos = ids.join("|");
    if (elegidos === g.elegidos) return;
    g.elegidos = elegidos;
    alSeleccionar(ids);
  };

  const terminar = (e: EventoDePuntero<HTMLElement>, cancelado: boolean) => {
    const g = gesto.current;
    gesto.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dibujar(null);
    if (g && !g.activo && !cancelado && !g.base.length) alSoltarSeleccion();
  };

  return {
    nodo,
    propsDelArea: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: EventoDePuntero<HTMLElement>) => terminar(e, false),
      onPointerCancel: (e: EventoDePuntero<HTMLElement>) => terminar(e, true),
    },
  };
}

/** El rectángulo del marco: oculto en reposo; el gesto le escribe lugar y tamaño (`useMarcoSeleccion`). */
export function MarcoSeleccion({ nodo }: { nodo: RefObject<HTMLDivElement | null> }) {
  return <div ref={nodo} className="tablero-marco-seleccion" aria-hidden="true" hidden />;
}
