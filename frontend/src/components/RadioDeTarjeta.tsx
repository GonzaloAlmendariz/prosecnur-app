import { forwardRef, type InputHTMLAttributes } from "react";
import "./radio-de-tarjeta.css";

/**
 * El radio de una opción cuya tarjeta, ficha o fila entera se pulsa: conserva el teclado y el lector de pantalla, y no
 * dibuja el círculo. La opción elegida se marca con el fondo y el borde de su `label`, que puede
 * tomar la forma del kit con `className="pulso-tarjeta-de-opcion"`. Para dos o tres opciones de una
 * o dos palabras no es esto: es `GlidingRadioGroup` con `pulso-segmentado`.
 */
export const RadioDeTarjeta = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "style">>(
  function RadioDeTarjeta(props, ref) {
    return <input {...props} ref={ref} type="radio" className="pulso-radio-de-tarjeta" />;
  },
);
