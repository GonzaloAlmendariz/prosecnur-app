/**
 * Asa de arrastre del kit (auditoría estética, pasada 8, C6). Hasta ahora cada
 * módulo dibujaba la suya con un ancho distinto (12, 16, 18 y 20 px) y casi
 * todas quedaban bajo los 24 px de zona de clic. Esta mide 24 de ancho y 28 de
 * alto como mínimo, se agarra con el puntero (`cursor: grab`) y no hace scroll
 * en pantallas táctiles (`touch-action: none`). Las librerías de arrastre le
 * pasan sus `listeners` y `attributes` como props y su `ref`.
 */
import { forwardRef, type ButtonHTMLAttributes } from "react";

import { GripVertical } from "../vendor/lucide-react";
import "./kit-asa.css";

export type AsaDeArrastreProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type"> & {
  /** Qué se mueve: "Mover la pregunta P3". Obligatorio: el asa no tiene texto visible. */
  "aria-label": string;
};

export const AsaDeArrastre = forwardRef<HTMLButtonElement, AsaDeArrastreProps>(function AsaDeArrastre(
  { className, ...props },
  ref,
) {
  return (
    <button ref={ref} type="button" className={className ? `pulso-asa ${className}` : "pulso-asa"} {...props}>
      <GripVertical size={14} aria-hidden="true" />
    </button>
  );
});
