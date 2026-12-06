// Controles de Probar que dependen de una apariencia (E2, 2026-12-06): fecha "Solo el año" o "Mes y año", número con
// separador de miles y selección múltiple desplegable (minimal). Fuera de FormSimulator, que ya pasa de 1000 líneas.

import type { ReactNode } from "react";
import { conMiles, fechaDeParcial, type AparienciaFecha } from "./columnasPrueba";

type Comun = { nombre: string; disabled?: boolean; ariaInvalid?: boolean };

/** Año o mes y año: se elige eso y se guarda el primer día, como en la plataforma. */
export function FechaParcial({ apariencia, valor, onCambio, nombre, disabled, ariaInvalid }: Comun & {
  apariencia: Exclude<AparienciaFecha, null>;
  valor: string;
  onCambio: (valor: string) => void;
}) {
  const esAnio = apariencia === "year";
  return (
    <input className="pulso-xfsim-input" type={esAnio ? "number" : "month"} min={esAnio ? 1900 : undefined}
      placeholder={esAnio ? "Año" : undefined} disabled={disabled} aria-label={nombre} aria-invalid={ariaInvalid}
      value={esAnio ? valor.slice(0, 4) : valor.slice(0, 7)}
      onChange={(event) => onCambio(fechaDeParcial(apariencia, event.target.value))} />
  );
}

/** thousands-sep: debajo del campo, la cifra con separador de miles. */
export function CifraConMiles({ valor }: { valor: string }) {
  return valor ? <output className="pulso-xfsim-hint">{conMiles(valor)}</output> : null;
}

/** minimal en selección múltiple: la lista se despliega desde un campo. */
export function MultipleDesplegable({ marcadas, children }: { marcadas: number; children: ReactNode }) {
  return (
    <details className="pulso-xfsim-minimal">
      <summary className="pulso-xfsim-input">{marcadas ? `${marcadas} marcada${marcadas === 1 ? "" : "s"}` : "Seleccionar"}</summary>
      {children}
    </details>
  );
}
