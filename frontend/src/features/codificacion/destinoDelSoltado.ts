// El destino del soltado de un arrastre: dónde cayó el fantasma, guardado para que su animación de soltado
// lo lea. Vive en un ref, no en estado: no pinta nada y cambia con cada movimiento del puntero.

import { useMemo, useRef } from "react";
import type { DropAnimationFunction } from "@dnd-kit/core";
import { animacionDeSoltadoHaciaElDestino, type RectDelDestino } from "./animacionDeSoltado";

export type DestinoDelSoltado = {
  /** Anota el rectángulo del destino válido sobre el que se soltó, o `null` si se soltó fuera o se canceló. */
  recordar: (rect: RectDelDestino | null) => void;
  /** Para `<DragOverlay dropAnimation>`: la misma función durante toda la vida del componente. */
  animacion: DropAnimationFunction;
};

export function useDestinoDelSoltado(): DestinoDelSoltado {
  const destino = useRef<RectDelDestino | null>(null);
  return useMemo(
    () => ({
      recordar: (rect) => {
        destino.current = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
      },
      animacion: animacionDeSoltadoHaciaElDestino(() => {
        // Se lee una sola vez por soltado: el siguiente arrastre empieza sin destino.
        const leido = destino.current;
        destino.current = null;
        return leido;
      }),
    }),
    [],
  );
}
