// El estado mínimo del fantasma de una lista de dnd-kit: qué id se tiene en la mano (para dibujar su réplica en el
// `DragOverlay`) y si el último soltado cambió el orden (para elegir cómo aterriza). Lo demás sigue en `useArrastreMazo`
// y en los `onDragEnd` de cada lista.

import { useMemo, useRef, useState } from "react";
import type { DragStartEvent } from "@dnd-kit/core";
import { crearAnimacionDeSoltado, movimientoReducido } from "./movimientoArrastre";

export function useFantasma() {
  const [activo, setActivo] = useState<string | null>(null);
  const cambio = useRef(false);
  const animacion = useMemo(() => crearAnimacionDeSoltado(() => cambio.current, false), []);
  return {
    /** El id que se arrastra, o `null`. */
    activo,
    /** Con movimiento reducido no hay animación de soltado. */
    dropAnimation: movimientoReducido() ? null : animacion,
    alEmpezar: ({ active }: DragStartEvent) => { cambio.current = false; setActivo(String(active.id)); },
    /** `huboCambio`: soltar dejó el orden distinto. Cancelar (Escape) llama sin argumento. */
    alTerminar: (huboCambio = false) => { cambio.current = huboCambio; setActivo(null); },
  };
}
