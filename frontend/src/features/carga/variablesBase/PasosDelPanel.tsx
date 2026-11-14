// Los pasos de un panel de Variables (calculada, anexar columnas), con la
// geometría de los de "Actualizar la fuente". Solo indican dónde se está: no se
// navega entre ellos, por eso es una lista y no un stepper con botones.

import { Check } from "../../../vendor/lucide-react";

export type EstadoDelPaso = "hecho" | "actual" | "pendiente";

export function PasosDelPanel<Id extends string>({
  pasos,
  estados,
  etiqueta,
}: {
  pasos: readonly { id: Id; rotulo: string }[];
  estados: Readonly<Record<Id, EstadoDelPaso>>;
  etiqueta: string;
}) {
  return (
    <ol className="pulso-vb-pasos" aria-label={etiqueta}>
      {pasos.map((p, i) => {
        const e = estados[p.id];
        return (
          <li key={p.id} data-e={e} aria-current={e === "actual" ? "step" : undefined}>
            <i aria-hidden="true">{e === "hecho" ? <Check size={12} /> : i + 1}</i>
            <span>{p.rotulo}</span>
            {e === "hecho" ? <span className="pulso-sr-only">, hecho</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
