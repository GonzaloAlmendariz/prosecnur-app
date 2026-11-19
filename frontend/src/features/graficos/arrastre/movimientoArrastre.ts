// Una sola sensación al reordenar en Gráficos. dnd-kit y la Web Animations API piden la duración y la curva en JS, no
// por variables CSS: por eso se repiten aquí con el nombre del token del que salen. Si cambian los tokens de
// `app/tokens.css`, se cambian en este archivo y en ningún otro (`movimientoArrastre.contract.test.ts` lo vigila).
//
//   --motion-dur-press  120 ms   DURACION_LEVANTE_MS    el fantasma se levanta al tomarlo
//   --motion-dur-fast   160 ms   DURACION_VUELTA_MS     el fantasma vuelve a su origen (el orden no cambió)
//   --motion-dur-base   220 ms   DURACION_ASENTAR_MS    lo que cambia de lugar se asienta
//   --motion-ease-out            CURVA_ASENTAR

import { defaultDropAnimationSideEffects, type DropAnimation } from "@dnd-kit/core";

export const DURACION_LEVANTE_MS = 120;
export const DURACION_VUELTA_MS = 160;
export const DURACION_ASENTAR_MS = 220;
export const CURVA_ASENTAR = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Entrada y destello de lo recién llegado a la Vista general (useFlipTarjetas). */
export const DURACION_ENTRADA_MS = 420;
export const DURACION_DESTELLO_MS = 900;
export const DURACION_DESTELLO_REDUCIDO_MS = 600;
export const DURACION_FUNDIDO_REDUCIDO_MS = 120;

/** La `transition` de `useSortable`: el mismo recorrido para las vecinas que se apartan y para lo que se asienta. */
export const TRANSICION_ORDENABLE = { duration: DURACION_ASENTAR_MS, easing: CURVA_ASENTAR } as const;

export const movimientoReducido = (): boolean =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Clase que el fantasma recibe al aterrizar: vuelve a su escala y su sombra mientras recorre el último tramo. */
export const CLASE_ATERRIZANDO = "is-aterrizando";

/**
 * El soltado del fantasma (`<DragOverlay dropAnimation>`). Con movimiento reducido es `null`: el fantasma se retira de
 * golpe. Si el orden cambió, aterriza en su sitio nuevo en 220 ms; si no, vuelve a su origen en 160 ms. La duración se
 * lee en el instante de soltar (por eso un getter): el orden se decide en `onDragEnd`, después de renderizar el prop.
 */
export function crearAnimacionDeSoltado(huboCambio: () => boolean, reducido: boolean = movimientoReducido()): DropAnimation | null {
  if (reducido) return null;
  return {
    get duration() { return huboCambio() ? DURACION_ASENTAR_MS : DURACION_VUELTA_MS; },
    easing: CURVA_ASENTAR,
    sideEffects: defaultDropAnimationSideEffects({
      styles: { active: { opacity: "0" } },
      className: { dragOverlay: CLASE_ATERRIZANDO },
    }),
  };
}
