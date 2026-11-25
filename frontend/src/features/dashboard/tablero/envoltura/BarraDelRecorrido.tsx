/**
 * Barra de la lectura de un recorrido: volver al tablero y presentar desde la escena a la vista. La dibuja el
 * tablero publicado sobre la lectura por escenas.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { ArrowLeft, Play } from "../../../../vendor/lucide-react";
import "./envoltura.css";

export function BarraDelRecorrido({ alVolver, alPresentar }: { alVolver: () => void; alPresentar: () => void }) {
  return (
    <div className="tb-env-recorrido-barra" data-exportar="no">
      <button type="button" className="tb-lector-boton" onClick={alVolver}>
        <ArrowLeft size={16} aria-hidden="true" />
        Volver al tablero
      </button>
      <button type="button" className="tb-lector-boton is-principal" onClick={alPresentar}>
        <Play size={15} aria-hidden="true" />
        Presentar
      </button>
    </div>
  );
}
