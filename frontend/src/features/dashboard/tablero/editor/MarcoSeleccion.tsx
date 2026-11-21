/**
 * Marco de selección (prototipo, `marco`): arrastrar sobre el fondo del lienzo
 * selecciona los bloques que toca. Con Mayús o Cmd o Ctrl suma a lo que ya estaba
 * elegido. Un clic en el fondo, sin arrastrar, suelta la selección.
 *
 * `useMarcoSeleccion` pone el gesto en el área del lienzo; `MarcoSeleccion` dibuja el
 * rectángulo. Los bloques se miden por layout (`offsetLeft`, `offsetTop`) al tocar.
 */

import { useRef, useState, type PointerEvent as EventoDePuntero, type RefObject } from "react";

import { conModificador } from "../../../../lib/teclado";
import { rectEntre, seTocan, type Rect } from "./geometriaLienzo";

/** Recorrido mínimo para que el gesto sea un marco y no un clic. */
const UMBRAL_PX = 6;

type Opciones = {
  rejilla: RefObject<HTMLElement | null>;
  /** Rectángulo de cada bloque en la rejilla, medido por layout. */
  rects: () => ReadonlyArray<{ id: string; rect: Rect }>;
  seleccion: () => readonly string[];
  alSeleccionar: (ids: string[]) => void;
  /** Clic en el fondo: suelta la selección. */
  alSoltarSeleccion: () => void;
};

export function useMarcoSeleccion({ rejilla, rects, seleccion, alSeleccionar, alSoltarSeleccion }: Opciones) {
  const [marco, setMarco] = useState<Rect | null>(null);
  const gesto = useRef<{ x0: number; y0: number; base: string[]; activo: boolean; origen: DOMRect } | null>(null);

  const punto = (e: { clientX: number; clientY: number }, origen: DOMRect) => ({ x: e.clientX - origen.left, y: e.clientY - origen.top });

  const onPointerDown = (e: EventoDePuntero<HTMLElement>) => {
    if (e.button !== 0 || !rejilla.current) return;
    // Solo el fondo: un bloque, un asa o un control tienen su propio gesto.
    if (e.target instanceof Element && e.target.closest(".tablero-celda, button, input, a, [role='menu']")) return;
    const origen = rejilla.current.getBoundingClientRect();
    const sumar = e.shiftKey || conModificador(e);
    // Sin esto el gesto selecciona el texto de la página (barra, bloques) mientras se dibuja el marco.
    e.preventDefault();
    gesto.current = { x0: e.clientX, y0: e.clientY, base: sumar ? [...seleccion()] : [], activo: false, origen };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: EventoDePuntero<HTMLElement>) => {
    const g = gesto.current;
    if (!g) return;
    if (!g.activo && Math.abs(e.clientX - g.x0) + Math.abs(e.clientY - g.y0) < UMBRAL_PX) return;
    g.activo = true;
    const r = rectEntre(punto({ clientX: g.x0, clientY: g.y0 }, g.origen), punto(e, g.origen));
    setMarco(r);
    const tocados = rects().filter((b) => seTocan(r, b.rect)).map((b) => b.id);
    alSeleccionar([...new Set([...g.base, ...tocados])]);
  };

  const terminar = (e: EventoDePuntero<HTMLElement>, cancelado: boolean) => {
    const g = gesto.current;
    gesto.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setMarco(null);
    if (g && !g.activo && !cancelado && !g.base.length) alSoltarSeleccion();
  };

  return {
    marco,
    propsDelArea: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: EventoDePuntero<HTMLElement>) => terminar(e, false),
      onPointerCancel: (e: EventoDePuntero<HTMLElement>) => terminar(e, true),
    },
  };
}

export function MarcoSeleccion({ marco }: { marco: Rect | null }) {
  if (!marco) return null;
  return (
    <div
      className="tablero-marco-seleccion"
      aria-hidden="true"
      style={{ transform: `translate(${marco.left}px, ${marco.top}px)`, width: marco.width, height: marco.height }}
    />
  );
}
