// El fantasma de las listas ordenables de Gráficos (Estructura, tira de miniaturas, mazo) no sale de la ventana. Viaja
// donde lo deja dnd-kit (sobre el nodo tomado, con el desplazamiento del puntero); este modificador solo lo frena en el
// borde. Sin él, a 1024x600 la réplica de una tarjeta del mazo (320x347) salía 92 px por la derecha y 81 por abajo ya
// en la ruta normal, y con el cursor en una esquina cualquier fantasma salía cientos de píxeles (P15 del loop del 19/11).

import type { Modifier } from "@dnd-kit/core";

/** Margen que el fantasma deja con el borde de la ventana: el mismo del fantasma de Codificar. */
export const MARGEN_DEL_FANTASMA = 8;

/** La posición `inicio` de una caja de `largo` dentro de `[margen, total - margen]`; si no cabe, pegada al margen. */
export function acotarEnEje(inicio: number, largo: number, total: number, margen: number = MARGEN_DEL_FANTASMA): number {
  const maximo = total - margen - largo;
  if (maximo < margen) return margen;
  return Math.min(Math.max(inicio, margen), maximo);
}

export const fantasmaAcotadoALaVentana: Modifier = ({ draggingNodeRect, overlayNodeRect, transform, windowRect }) => {
  if (!draggingNodeRect) return transform;
  const caja = overlayNodeRect ?? draggingNodeRect;
  const ancho = windowRect?.width ?? (typeof window !== "undefined" ? window.innerWidth : 0);
  const alto = windowRect?.height ?? (typeof window !== "undefined" ? window.innerHeight : 0);
  if (!ancho || !alto) return transform;
  const left = acotarEnEje(draggingNodeRect.left + transform.x, caja.width, ancho);
  const top = acotarEnEje(draggingNodeRect.top + transform.y, caja.height, alto);
  return { ...transform, x: left - draggingNodeRect.left, y: top - draggingNodeRect.top };
};
