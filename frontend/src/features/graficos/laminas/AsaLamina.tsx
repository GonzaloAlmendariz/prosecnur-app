// El asa para reordenar una lámina en la Estructura o en la tira (patrón de mazoResumen/AsaMazo.tsx): lo único que
// inicia el arrastre, con puntero o con teclado (espacio y flechas). Va al lado del botón de la fila, no dentro: un
// botón no puede contener otro, y Enter sobre la fila sigue abriendo la lámina.

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { AsaDeArrastre } from "../../../components/AsaDeArrastre";
import "./ordenLaminas.css";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "aria-label"> & {
  /** Nombre accesible completo: «Mover lámina 3: Satisfacción general». */
  etiqueta: string;
  donde: "estructura" | "tira";
};

export const AsaLamina = forwardRef<HTMLButtonElement, Props>(function AsaLamina({ etiqueta, donde, className, ...rest }, ref) {
  // El asa del kit (AsaDeArrastre, 24 px de ancho como mínimo); la clase propia solo la ubica en la fila o la tira.
  return (
    <AsaDeArrastre
      {...rest}
      ref={ref}
      className={`pulso-f6-asa-lamina is-${donde}${className ? ` ${className}` : ""}`}
      aria-label={etiqueta}
      title="El orden se cambia arrastrando (o con espacio y flechas)"
    />
  );
});
