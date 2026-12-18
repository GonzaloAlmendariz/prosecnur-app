/**
 * Barra de la lectura de un recorrido: volver al tablero y presentar desde la escena a la vista. Un recorrido
 * publicado aparte (dos entregables, 2026-12-18) no tiene tablero al que volver: se monta sin `alVolver`. La dibuja el
 * tablero publicado sobre la lectura por escenas.
 *
 * En la app, "Presentar" ya está en el control "Armar, Leer, Presentar" de la barra del módulo, en el mismo sitio en
 * los tres modos: la lectura de la app monta esta barra sin `alPresentar` y no lo repite (auditoría del editor, T8).
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { ArrowLeft, Play } from "../../../../vendor/lucide-react";
import "./envoltura.css";

export function BarraDelRecorrido({ alVolver, alPresentar }: { alVolver?: () => void; alPresentar?: () => void }) {
  return (
    <div className="tb-env-recorrido-barra" data-exportar="no" data-solo={alVolver ? undefined : "si"}>
      {alVolver ? (
        <button type="button" className="tb-lector-boton" onClick={alVolver}>
          <ArrowLeft size={16} aria-hidden="true" />
          Volver al tablero
        </button>
      ) : null}
      {alPresentar ? (
        <button type="button" className="tb-lector-boton is-principal" onClick={alPresentar}>
          <Play size={15} aria-hidden="true" />
          Presentar
        </button>
      ) : null}
    </div>
  );
}
