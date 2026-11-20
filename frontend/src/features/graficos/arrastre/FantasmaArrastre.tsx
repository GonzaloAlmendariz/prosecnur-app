// El fantasma de una lista de dnd-kit: un `DragOverlay` en un portal sobre el body (un ancestro con transform, como el
// diálogo del mazo, haría de bloque contenedor de su `position: fixed` y lo separaría del cursor). Dibuja la réplica
// que le pasa la lista, levantada con un gesto corto (fantasmaArrastre.css). El nodo de origen queda como hueco
// atenuado por la clase `is-arrastrando` de su propia lista. Sin montar (render de servidor, primer cuadro) no dibuja
// nada: el portal necesita el documento.

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DragOverlay, type DropAnimation } from "@dnd-kit/core";
import { fantasmaAcotadoALaVentana } from "./acotarFantasma";
import "./fantasmaArrastre.css";

type Props = {
  dropAnimation: DropAnimation | null;
  /** Variante de forma, para el radio de la sombra: `fila`, `miniatura` o `tarjeta`. */
  forma: "fila" | "miniatura" | "tarjeta";
  /** La réplica del elemento tomado, o `null` si no se arrastra nada. */
  children: ReactNode;
};

/** El fantasma no sale de la ventana (acotarFantasma.ts). */
const MODIFICADORES = [fantasmaAcotadoALaVentana];

export function FantasmaArrastre({ dropAnimation, forma, children }: Props) {
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (!montado) return null;
  return createPortal(
    <DragOverlay dropAnimation={dropAnimation} zIndex={1600} modifiers={MODIFICADORES}>
      {children ? <div className={`pulso-f6-fantasma is-${forma}`} aria-hidden="true">{children}</div> : null}
    </DragOverlay>,
    document.body,
  );
}
