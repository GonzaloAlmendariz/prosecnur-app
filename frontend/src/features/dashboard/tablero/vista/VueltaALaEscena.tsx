/**
 * Mientras se explora el tablero desde la sala abierta sobre la página (prototipo aprobado del foco, `tablero.js`,
 * `.tab-vuelta`): al pie, "Explorando desde la escena N" y "Volver a la escena", que abre la sala otra vez en el mismo
 * paso, con el bloque volando desde la página. Esc hace lo mismo. Los filtros de la escena que la página no tiene se dicen.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect } from "react";
import { Presentation } from "../../../../vendor/lucide-react";
import "./salaDesdeLaPagina.css";

export function VueltaALaEscena({ escena, alVolver }: { escena: number; alVolver: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.closest("[aria-modal='true'], [role='menu'], [role='listbox']")) return;
      e.preventDefault();
      alVolver();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [alVolver]);
  return (
    <div className="tb-vuelta" role="region" aria-label="Recorrido" data-exportar="no">
      <span className="tb-vuelta-cuenta">{`Explorando desde la escena ${escena}`}</span>
      <button type="button" className="tb-lector-boton is-principal" onClick={alVolver}>
        <Presentation size={14} aria-hidden="true" />
        Volver a la escena
      </button>
    </div>
  );
}
