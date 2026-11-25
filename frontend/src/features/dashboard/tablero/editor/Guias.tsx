/**
 * Guías de alineación mientras se arrastra o se redimensiona (prototipo, `guias`):
 * una línea donde el borde del bloque coincide con el borde de otro. Se dibujan en la
 * capa de pantalla del lienzo (`zoom/CapaDePantalla.tsx`), con los rectángulos ya a
 * escala: la línea mide un píxel a cualquier zoom. Solo dibujan; no reciben el
 * puntero ni las anuncia el lector.
 */

import { guiasDe, type Rect } from "./geometriaLienzo";

export type GuiasProps = {
  /** El bloque que se mueve o cambia de tamaño, donde caería. */
  activo: Rect;
  otros: readonly Rect[];
};

export function Guias({ activo, otros }: GuiasProps) {
  const { x, y } = guiasDe(activo, otros);
  return (
    <div className="tablero-guias" aria-hidden="true">
      {x.map((v) => <i key={`x${v}`} className="tablero-guia is-x" style={{ transform: `translateX(${v}px)` }} />)}
      {y.map((v) => <i key={`y${v}`} className="tablero-guia is-y" style={{ transform: `translateY(${v}px)` }} />)}
    </div>
  );
}
