// Una de las dos maneras de empezar el asistente de Dimensiones (paso 1): tesela con
// el ícono, el nombre del camino, una línea con lo que implica y su botón. Las dos
// tarjetas son pares (mismo marco); el botón es la única parte interactiva.

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import type { LucideIcon } from "../../../../vendor/lucide-react";

export function PlantillaCard({ icono: Icono, titulo, descripcion, accion, principal = false, onElegir }: {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
  accion: string;
  /** El camino sugerido lleva el botón primario. */
  principal?: boolean;
  onElegir: () => void;
}) {
  return (
    <Panel className="dimensiones-opcion" data-qa-geometry-member="true" aria-label={titulo}>
      <span className="dimensiones-opcion-tesela" aria-hidden="true">
        <Icono size={18} aria-hidden="true" />
      </span>
      <h3>{titulo}</h3>
      <p>{descripcion}</p>
      <PulsoButton variant={principal ? "primary" : "secondary"} onClick={onElegir}>
        {accion}
      </PulsoButton>
    </Panel>
  );
}
