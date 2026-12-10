import { useLayoutEffect, useRef, useState } from "react";

import type { InterruptorDeVidrioProps } from "../../lib/vidrio/contexto";
import { Switch } from "../../vendor/liquid-glass/controls/Switch";

/**
 * Color del interruptor encendido. La librería pide un color resuelto (hex o rgb), no una variable:
 * se mide el acento del módulo con un elemento de prueba junto al control.
 */
function acentoDe(zona: Element | null): string | undefined {
  if (!zona) return undefined;
  const prueba = document.createElement("span");
  prueba.style.color = "var(--module-accent, var(--pulso-primary))";
  zona.appendChild(prueba);
  const color = getComputedStyle(prueba).color;
  prueba.remove();
  return color || undefined;
}

/**
 * PulsoSwitch en vidrio: el `Switch` de la librería en tamaño `sm` (22 px). La librería no recibe
 * `aria-label`, así que sin rótulo visible el nombre accesible se le pone al control después de montar.
 */
export function InterruptorDeVidrio({ checked, onCheckedChange, rotulo, visible, disabled, id, className, title }: InterruptorDeVidrioProps) {
  const caja = useRef<HTMLSpanElement | null>(null);
  const [color, setColor] = useState<string | undefined>(undefined);

  useLayoutEffect(() => {
    setColor(acentoDe(caja.current));
  }, []);

  useLayoutEffect(() => {
    const control = caja.current?.querySelector('[role="switch"]');
    if (!control) return;
    if (!visible) control.setAttribute("aria-label", rotulo);
    if (id) control.setAttribute("data-pulso-id", id);
  }, [rotulo, visible, id]);

  return (
    <span ref={caja} className={["pulso-vidrio-interruptor", className].filter(Boolean).join(" ")} title={title} data-vidrio-control="">
      <Switch size="sm" color={color} label={visible ? rotulo : ""} checked={checked} onChange={onCheckedChange} disabled={disabled} />
    </span>
  );
}
