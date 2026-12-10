import { useLayoutEffect, useRef } from "react";

import type { ListaDeVidrioProps } from "../../lib/vidrio/contexto";
import { GlassSelect } from "../../vendor/liquid-glass/glass-select";

/**
 * PulsoSelect en vidrio: `GlassSelect` de la librería llevado a 32 px. Su rótulo propio queda solo para
 * el lector de pantalla, porque en la app el rótulo visible lo pone `PulsoField` o la barra. Dentro de
 * un campo, el control se nombra con el rótulo del campo.
 */
export function ListaDeVidrio({ value, onValueChange, options, placeholder, disabled, name, ariaLabel, etiquetadaPor, describedBy, className }: ListaDeVidrioProps) {
  const caja = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const disparador = caja.current?.querySelector("[data-glass-host]");
    if (!disparador) return;
    if (!ariaLabel && etiquetadaPor) disparador.setAttribute("aria-labelledby", etiquetadaPor);
    if (describedBy) disparador.setAttribute("aria-describedby", describedBy);
  }, [ariaLabel, etiquetadaPor, describedBy]);

  return (
    <span ref={caja} className={["pulso-vidrio-lista", className].filter(Boolean).join(" ")} data-vidrio-control="">
      <GlassSelect
        label={ariaLabel ?? ""}
        value={value ?? null}
        onValueChange={(siguiente) => {
          if (siguiente !== null) onValueChange(siguiente);
        }}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        name={name}
        className="pulso-vidrio-lista-cuerpo"
      />
    </span>
  );
}
