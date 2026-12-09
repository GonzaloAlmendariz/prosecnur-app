// Los pasos de un diálogo o panel de varios pasos (B6 de las mejoras finas, 9 dic 2026). Antes había cuatro dibujos:
// círculos con línea, números con línea a todo el ancho, texto "1. Pregunta 2. Forma" y un cuarto en Monitoreo. Este
// es el único para un recorrido que solo indica dónde se está: es una lista, no se navega entre pasos. El stepper
// que sí navega es StageStepper.

import { Check } from "../vendor/lucide-react";
import "./kit-pasos.css";

export type EstadoDelPaso = "hecho" | "actual" | "pendiente";

/** Estado de cada paso a partir del índice del actual: los anteriores, hechos; los siguientes, pendientes. */
export function estadosPorIndice<Id extends string>(
  pasos: readonly { id: Id }[],
  actual: Id,
): Record<Id, EstadoDelPaso> {
  const indice = pasos.findIndex((p) => p.id === actual);
  return Object.fromEntries(
    pasos.map((p, i) => [p.id, i === indice ? "actual" : i < indice ? "hecho" : "pendiente"]),
  ) as Record<Id, EstadoDelPaso>;
}

export function PasosDeDialogo<Id extends string>({
  pasos,
  estados,
  etiqueta,
  className,
}: {
  pasos: readonly { id: Id; rotulo: string }[];
  estados: Readonly<Record<Id, EstadoDelPaso>>;
  /** Nombre accesible de la lista ("Pasos para anexar columnas"). */
  etiqueta: string;
  className?: string;
}) {
  return (
    <ol className={["pulso-pasos", className].filter(Boolean).join(" ")} aria-label={etiqueta}>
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
