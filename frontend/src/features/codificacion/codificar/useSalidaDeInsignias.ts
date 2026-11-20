// La insignia del código que se quita de una respuesta sale con fundido y las que quedan se corren a cerrar el hueco
// (C10 del pedido del 19/11). Un código se quita por tres caminos (la X de la insignia, "Quitar último" de la barra de
// selección y la tecla de borrar), así que la salida no cuelga del clic sino del cambio de códigos de la fila.
//
// La fila mide sus insignias cada vez que cambian sus códigos (y al montarse, si tiene alguno): las filas van
// memorizadas, así que eso es una medida por cambio y no por render. Las cajas son de layout (sin transform), relativas
// a la fila, y valen mientras la fila conserve su ancho; si cambió (la ventana se redimensionó), la insignia se va en
// seco.
// Solo transform y opacity; con movimiento reducido, en seco. Duración y curva: las de useDeslizarTarjetas.

import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  CURVA_CERRAR,
  DURACION_DESLIZAR_MS,
  fundirCopia,
  movimientoReducido,
  planDeDeslizamiento,
  type Caja,
} from "./useDeslizarTarjetas";

/** El atributo con el id del código en cada insignia de la fila. */
export const ATRIBUTO_DE_LA_INSIGNIA = "data-insignia-id";

type Medida = { ancho: number; cajas: Map<string, Caja>; nodos: Map<string, HTMLElement> };

function insignias(fila: HTMLElement): Map<string, HTMLElement> {
  const m = new Map<string, HTMLElement>();
  fila.querySelectorAll<HTMLElement>(`[${ATRIBUTO_DE_LA_INSIGNIA}]`).forEach((el) => {
    const id = el.getAttribute(ATRIBUTO_DE_LA_INSIGNIA);
    if (id && !el.hasAttribute("data-codigo-saliendo")) m.set(id, el);
  });
  return m;
}

/**
 * Caja de layout de la insignia relativa a la fila, sin transform: la insignia recién agregada entra con un
 * desplazamiento, y medirla con `getBoundingClientRect` a mitad del gesto guardaba una caja corrida unos píxeles que
 * después era el punto de partida de su salida o de su deslizamiento.
 */
function cajaDeLayout(nodo: HTMLElement, fila: HTMLElement): Caja {
  let x = 0;
  let y = 0;
  let actual: HTMLElement | null = nodo;
  while (actual && actual !== fila) {
    x += actual.offsetLeft;
    y += actual.offsetTop;
    const padre: Element | null = actual.offsetParent;
    actual = padre instanceof HTMLElement ? padre : null;
  }
  if (actual !== fila) {
    // La fila no es ancestro posicionado de la insignia (no debería pasar): medida visual de respaldo.
    const r = nodo.getBoundingClientRect();
    const base = fila.getBoundingClientRect();
    return { x: r.left - base.left, y: r.top - base.top, ancho: r.width, alto: r.height };
  }
  return { x, y, ancho: nodo.offsetWidth, alto: nodo.offsetHeight };
}

function medirInsignias(fila: HTMLElement, nodos: Map<string, HTMLElement>): Map<string, Caja> {
  const m = new Map<string, Caja>();
  nodos.forEach((el, id) => m.set(id, cajaDeLayout(el, fila)));
  return m;
}

/** La fila debe tener `position: relative` y cada insignia el atributo `data-insignia-id`. */
export function useSalidaDeInsignias(fila: RefObject<HTMLElement | null>, ids: readonly string[]): void {
  const previa = useRef<Medida | null>(null);
  const firma = ids.join("\u0001");

  useLayoutEffect(() => {
    const el = fila.current;
    const antes = previa.current;
    if (!el || (!ids.length && !antes)) {
      previa.current = null;
      return;
    }
    const nodos = insignias(el);
    const ancho = el.offsetWidth;
    const cajas = medirInsignias(el, nodos);
    previa.current = nodos.size ? { ancho, cajas, nodos } : null;
    if (!antes || Math.abs(antes.ancho - ancho) > 0.5 || movimientoReducido()) return;
    const plan = planDeDeslizamiento(antes.cajas, cajas);
    // Solo se anima lo que sale: el código que entra ya tiene el gesto de recién agregado.
    if (!plan || !plan.quitados.length) return;
    for (const id of plan.quitados) {
      const nodo = antes.nodos.get(id);
      const caja = antes.cajas.get(id);
      if (nodo && caja) fundirCopia(el, nodo, caja, ATRIBUTO_DE_LA_INSIGNIA);
    }
    for (const { id, dx, dy } of plan.desplazamientos) {
      const nodo = nodos.get(id);
      if (!nodo || typeof nodo.animate !== "function") continue;
      nodo.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
        duration: DURACION_DESLIZAR_MS,
        easing: CURVA_CERRAR,
      });
    }
    // `ids` entra por su firma: el arreglo cambia de identidad en cada render de la fila.
  }, [firma, fila]);
}
