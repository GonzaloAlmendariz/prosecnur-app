/**
 * Escenario: la lámina elegida en 16:9 al centro, tan grande como cabe, con su posición
 * y "Presentar desde aquí" al pie (prototipo aprobado, `recorridos.js`; captura
 * `22-v16-rec-editor`). La lámina se dibuja con sus cifras de R y el filtro de su paso.
 */

import { useCallback } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { Play } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import type { Paso, Recorrido } from "../modelo/tipos";
import { LaminaConCifras } from "./LaminaConCifras";

export type EscenarioProps = {
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  alPresentar: () => void;
};

export function Escenario({ recorrido, paso, indice, alPresentar }: EscenarioProps) {
  const alCalcular = useCallback((calculando: boolean) => useRecorridosStore.getState().ponerCalculando(calculando), []);
  return (
    <section className="tablero-rec-escenario" aria-label={`Lámina ${indice + 1} en edición`}>
      <div className="tablero-rec-escenario-caja" data-qa-geometry-group="tablero/recorridos-escenario" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
        <LaminaConCifras key={paso.id} recorrido={recorrido} paso={paso} indice={indice} modo="escenario" className="tablero-rec-escenario-lamina" alCalcular={alCalcular} />
      </div>
      <div className="tablero-rec-escenario-pie">
        <span>{`Lámina ${indice + 1} de ${recorrido.pasos.length}`}</span>
        <PulsoButton variant="ghost" size="sm" onClick={alPresentar}>
          <Play size={14} aria-hidden="true" />
          Presentar desde aquí
        </PulsoButton>
      </div>
    </section>
  );
}
