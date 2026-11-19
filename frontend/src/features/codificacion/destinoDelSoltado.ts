// El destino del soltado de un arrastre: dónde cayó el fantasma, guardado para que su animación de soltado
// lo lea, y lo que hay que hacer cuando el fantasma llega. Vive en refs, no en estado: no pinta nada y cambia
// con cada movimiento del puntero.
//
// Por qué se espera la llegada: si el soltado saca la fila de la lista (con el filtro "Por codificar", asignar
// la retira), dnd-kit ya no encuentra el nodo de origen y no anima el soltado; el fantasma desaparece en seco.
// Por eso la acción (asignar, el pulso del receptor) corre al terminar el viaje, con la fila todavía montada.

import { useEffect, useMemo, useRef } from "react";
import type { DropAnimationFunction } from "@dnd-kit/core";
import { animacionDeSoltadoHaciaElDestino, DURACION_HACIA_EL_DESTINO_MS, type RectDelDestino } from "./animacionDeSoltado";

/** Si la librería no llegara a animar el soltado, la acción corre igual pasado este margen. */
export const MARGEN_DE_LA_ACCION_MS = DURACION_HACIA_EL_DESTINO_MS + 180;

export type DestinoDelSoltado = {
  /**
   * Anota el rectángulo del destino válido sobre el que se soltó, o `null` si se soltó fuera o se canceló.
   * `alLlegar`, si se pasa, corre cuando el fantasma termina su viaje al destino (una sola vez); sin destino
   * corre en el acto.
   */
  recordar: (rect: RectDelDestino | null, alLlegar?: () => void) => void;
  /** Para `<DragOverlay dropAnimation>`: la misma función durante toda la vida del componente. */
  animacion: DropAnimationFunction;
};

export function useDestinoDelSoltado(): DestinoDelSoltado {
  const destino = useRef<RectDelDestino | null>(null);
  const pendiente = useRef<(() => void) | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  const valor = useMemo<DestinoDelSoltado>(() => {
    const ejecutarPendiente = () => {
      if (reloj.current) clearTimeout(reloj.current);
      reloj.current = null;
      const accion = pendiente.current;
      pendiente.current = null;
      accion?.();
    };
    const base = animacionDeSoltadoHaciaElDestino(() => {
      // Se lee una sola vez por soltado: el siguiente arrastre empieza sin destino.
      const leido = destino.current;
      destino.current = null;
      return leido;
    });
    return {
      recordar: (rect, alLlegar) => {
        ejecutarPendiente();
        destino.current = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
        if (!alLlegar) return;
        if (!rect) {
          alLlegar();
          return;
        }
        pendiente.current = alLlegar;
        reloj.current = setTimeout(ejecutarPendiente, MARGEN_DE_LA_ACCION_MS);
      },
      animacion: (argumentos) => {
        const viaje = base(argumentos);
        if (!viaje) {
          ejecutarPendiente();
          return;
        }
        return viaje.then(ejecutarPendiente);
      },
    };
  }, []);

  // Al desmontar, lo que quedó pendiente se hace: soltar nunca se pierde.
  useEffect(() => () => {
    if (reloj.current) clearTimeout(reloj.current);
    const accion = pendiente.current;
    pendiente.current = null;
    accion?.();
  }, []);

  return valor;
}
