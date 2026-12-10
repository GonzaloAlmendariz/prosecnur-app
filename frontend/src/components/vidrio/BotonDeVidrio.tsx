import type { MouseEvent } from "react";

import type { BotonDeVidrioProps } from "../../lib/vidrio/contexto";
import { GlassButton } from "../../vendor/liquid-glass/glass-button";

type Click = (evento: MouseEvent<HTMLElement>) => unknown;

/**
 * PulsoButton primario o secundario en vidrio: `GlassButton` de la librería con sus valores por
 * defecto. El primario es vidrio teñido con el acento del módulo; el secundario, vidrio claro.
 * Controles de 32 px (40 en `lg`), como fijó la prueba v9.
 */
export function BotonDeVidrio({ principal, tamano, className, children, ref, nativas, type }: BotonDeVidrioProps) {
  const { onClick, ...resto } = nativas as { onClick?: Click };
  return (
    <GlassButton
      {...resto}
      ref={ref}
      type={type}
      size={tamano === "barra" ? "md" : "sm"}
      material={principal ? "tinted" : "clear"}
      iconPosition="start"
      // El botón de la librería espera una promesa que devuelva onClick y queda pendiente hasta que se
      // resuelva. Los manejadores del kit no cuentan con eso: se llaman igual que en un <button>.
      onClick={onClick ? (evento: MouseEvent<HTMLElement>) => void onClick(evento) : undefined}
      className={["pulso-vidrio-boton", principal ? "pulso-vidrio-boton--principal" : null, className].filter(Boolean).join(" ")}
      data-vidrio=""
    >
      {children}
    </GlassButton>
  );
}
