import { forwardRef, type CSSProperties, type TextareaHTMLAttributes } from "react";
import { joinDescribedBy, usePulsoFieldControl } from "./PulsoField";
import type { PulsoInputSize } from "./PulsoInput";
import "./kit-inputs.css";

export type PulsoTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> & {
  /** Mismo cuerpo de letra y relleno que `PulsoInput`: `md` o `sm`. */
  size?: PulsoInputSize;
  /** Marca el control en error (`aria-invalid`). Dentro de un `PulsoField` con `error` se activa solo. */
  invalid?: boolean;
  /** Líneas visibles cuando el texto es corto. */
  lineas?: number;
  /** Líneas a las que crece con el contenido antes de desplazar por dentro. */
  lineasMaximas?: number;
};

/**
 * **El campo de varias líneas del kit.** Es `PulsoInput` cuando el valor no cabe
 * en una línea: una lista separada por comas, una nota. Crece con su contenido
 * entre `lineas` y `lineasMaximas` y después desplaza por dentro; no se
 * redimensiona a mano. Dentro de un `PulsoField` toma el id del label y el
 * `aria-describedby` del hint o del error.
 */
export const PulsoTextarea = forwardRef<HTMLTextAreaElement, PulsoTextareaProps>(function PulsoTextarea(
  {
    size = "md",
    invalid,
    lineas = 2,
    lineasMaximas = 6,
    id,
    className,
    style,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    ...textareaProps
  },
  ref,
) {
  const field = usePulsoFieldControl();
  const isInvalid = Boolean(invalid) || Boolean(field?.invalid) || ariaInvalid === true || ariaInvalid === "true";
  const tope = Math.max(lineas, lineasMaximas);
  return (
    <textarea
      {...textareaProps}
      ref={ref}
      rows={lineas}
      id={id ?? field?.controlId}
      aria-describedby={joinDescribedBy(field?.describedBy, ariaDescribedBy)}
      aria-invalid={isInvalid ? true : undefined}
      className={["pulso-input", "pulso-textarea", size === "sm" ? "pulso-input--sm" : null, className].filter(Boolean).join(" ")}
      style={{ "--pulso-textarea-lineas": lineas, "--pulso-textarea-tope": tope, ...style } as CSSProperties}
    />
  );
});
