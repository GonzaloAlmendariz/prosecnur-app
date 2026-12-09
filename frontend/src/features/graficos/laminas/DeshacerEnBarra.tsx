// Deshacer y rehacer en la barra de la lámina (R2, 2026-12-09): bajaron de la barra del informe, que pasó a ser la
// cabecera de pestaña. Siguen también en el menú ⋯ de la cabecera y con sus atajos.
import { PulsoButton } from "../../../components/PulsoButton";
import { teclaMod } from "../../../lib/teclado";
import { Redo2, Undo2 } from "../../../vendor/lucide-react";
import { usePlanStore } from "../store";

const MOD = teclaMod();

export function DeshacerEnBarra() {
  const past = usePlanStore((s) => s.past.length);
  const future = usePlanStore((s) => s.future.length);
  const undo = usePlanStore((s) => s.undo);
  const redo = usePlanStore((s) => s.redo);
  return (
    <span className="pulso-f6-visor-deshacer" role="group" aria-label="Deshacer y rehacer">
      <PulsoButton variant="icon" tone="quiet" onClick={undo} disabled={past === 0}
        aria-label="Deshacer" title={past === 0 ? "Nada que deshacer" : `Deshacer (${MOD}+Z)`}>
        <Undo2 aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" tone="quiet" onClick={redo} disabled={future === 0}
        aria-label="Rehacer" title={future === 0 ? "Nada que rehacer" : `Rehacer (${MOD}+Shift+Z)`}>
        <Redo2 aria-hidden="true" />
      </PulsoButton>
    </span>
  );
}
