/**
 * Campo de una meta (propuestas y tabla de Meta): se lee como cifra con separador de miles y se edita al enfocarlo.
 * `type="number"` no admite separador, por eso es texto con teclado numérico. El valor que sale sigue siendo un
 * número; vacío sale 0 y el campo dice "Sin meta" o, si el motor propone una, la muestra como sugerencia.
 */
import { useState } from "react";

import { formatoConteo } from "../../../lib/formatoNumero";

export const SIN_META = "Sin meta";

/** La cifra en reposo: con separador de miles, o vacía si no hay meta. */
export function cifraDeMeta(valor: number | null | undefined): string {
  return typeof valor === "number" && Number.isFinite(valor) && valor > 0 ? formatoConteo(Math.round(valor)) : "";
}

export function CampoMeta({ valor, etiqueta, excede, titulo, sugerido, className = "cmg-campo-meta", onChange, onFocus }: {
  valor: number | null | undefined;
  etiqueta: string;
  /** La meta exige más respuesta que la esperada del actor. */
  excede: boolean;
  titulo?: string;
  /** Meta que aplicará el motor si el campo queda vacío: se muestra como sugerencia, no como valor. */
  sugerido?: number | null;
  className?: string;
  onChange: (valor: number) => void;
  onFocus?: () => void;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const reposo = cifraDeMeta(valor);
  const sugerencia = cifraDeMeta(sugerido);
  return (
    <input
      className={className}
      type="text"
      inputMode="numeric"
      aria-label={etiqueta}
      aria-invalid={excede || undefined}
      title={titulo}
      placeholder={sugerencia || SIN_META}
      data-excede={excede ? "true" : undefined}
      value={borrador ?? reposo}
      onFocus={(e) => {
        setBorrador(reposo.replace(/[^\d]/g, ""));
        onFocus?.();
        // Se selecciona después de que el campo muestre la cifra sin separador.
        const campo = e.currentTarget;
        requestAnimationFrame(() => campo.select());
      }}
      onBlur={() => setBorrador(null)}
      onChange={(e) => {
        const limpio = e.currentTarget.value.replace(/[^\d]/g, "");
        setBorrador(limpio);
        onChange(limpio ? Number(limpio) : 0);
      }}
    />
  );
}

/**
 * Campo del margen de una meta: muestra el margen que da la meta y, si se escribe uno, propone la meta que lo da
 * (`onMargen` recibe el margen como proporción, 0.05 para "5"). Al salir vuelve a mostrar el margen de la meta,
 * que puede quedar algo por debajo del escrito por el redondeo.
 */
export function CampoMargen({ margen, etiqueta, onMargen, onFocus }: {
  margen: number | null;
  etiqueta: string;
  onMargen: (margen: number) => void;
  onFocus?: () => void;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const visible = margen == null ? "" : (margen * 100).toFixed(1);
  return (
    <label className="cmg-campo-margen">
      <span aria-hidden="true">±</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={etiqueta}
        value={borrador ?? visible}
        onFocus={(e) => {
          setBorrador(visible);
          onFocus?.();
          const campo = e.currentTarget;
          requestAnimationFrame(() => campo.select());
        }}
        onBlur={() => setBorrador(null)}
        onChange={(e) => {
          const texto = e.currentTarget.value.replace(",", ".").replace(/[^\d.]/g, "");
          setBorrador(texto);
          const valor = Number(texto);
          if (texto && Number.isFinite(valor) && valor > 0 && valor < 100) onMargen(valor / 100);
        }}
      />
      <span aria-hidden="true">pp</span>
    </label>
  );
}
