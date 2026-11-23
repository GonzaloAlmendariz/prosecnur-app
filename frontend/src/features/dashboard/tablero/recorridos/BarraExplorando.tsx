/**
 * Barra "Explorando desde la escena N" con "Volver a la escena" (prototipo aprobado,
 * `recorridos.js`, `barraExplorar`; capturas `22-v14-rec-explorando`,
 * `13-recorrido-explorando`): mientras se explora el tablero desde una escena, flota al pie
 * de la Vista previa. Volver (o Esc) abre otra vez la escena, y la presentación si se
 * presentaba. Volver a Recorridos por otro camino olvida la exploración (`SeccionRecorridos`).
 */

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { Presentation } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";

export function BarraExplorando() {
  const explorando = useRecorridosStore((s) => s.explorando);
  const navigate = useNavigate();
  const volverA = explorando?.volverA ?? null;

  useEffect(() => {
    if (!volverA) return undefined;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.closest("[aria-modal='true'], [role='menu'], [role='listbox']")) return;
      e.preventDefault();
      useRecorridosStore.getState().explorar(null);
      navigate(volverA);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [volverA, navigate]);

  if (!explorando) return null;
  return (
    <div className="tablero-rec-explorando" role="region" aria-label="Recorrido">
      <span className="tablero-rec-explorando-cuenta">{`Explorando desde la escena ${explorando.indice + 1}`}</span>
      <PulsoButton
        variant="primary"
        size="sm"
        onClick={() => {
          useRecorridosStore.getState().explorar(null);
          navigate(explorando.volverA);
        }}
      >
        <Presentation size={14} aria-hidden="true" />
        Volver a la escena
      </PulsoButton>
    </div>
  );
}
