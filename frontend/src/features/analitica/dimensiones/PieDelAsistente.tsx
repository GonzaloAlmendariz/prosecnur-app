// El pie del asistente de Dimensiones: Atrás a la izquierda, el motivo por el que
// no se puede seguir (o el resultado) al centro y la acción del paso a la derecha.
// Lo usan el contenedor del asistente (pasos 2 a 4) y el paso 5, que calcula.

import type { ReactNode } from "react";

import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { ArrowLeft } from "../../../vendor/lucide-react";

export function PieDelAsistente({ onAtras, aviso, tonoAviso, accion }: {
  onAtras: () => void;
  /** Por qué no se puede seguir, o el resultado del paso. */
  aviso?: ReactNode;
  tonoAviso?: "neutro" | "error";
  /** El botón principal del paso. */
  accion: ReactNode;
}) {
  return (
    <Panel variant="subtle" className="dimensiones-asistente-pie" aria-label="Navegación del asistente">
      <PulsoButton variant="secondary" onClick={onAtras}>
        <ArrowLeft size={14} aria-hidden="true" /> Atrás
      </PulsoButton>
      <span
        className="dimensiones-asistente-pie-aviso"
        role={tonoAviso === "error" ? "alert" : "status"}
        data-tono={tonoAviso ?? "neutro"}
      >
        {aviso}
      </span>
      {accion}
    </Panel>
  );
}
