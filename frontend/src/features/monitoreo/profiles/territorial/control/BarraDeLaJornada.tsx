import { Play } from "../../../../../vendor/lucide-react";
import { fmt } from "../rotulos";

/**
 * Barra de la reproducción bajo el mapa de la jornada: reproducir o pausar, el
 * deslizador (un paso por formulario) y dónde va ("3 de 11, 10:14"). Mismas
 * piezas que la de Recorrido por GPS.
 */
export function BarraDeLaJornada({
  reproduciendo,
  indice,
  total,
  hora,
  onAlternar,
  onMover,
}: {
  reproduciendo: boolean;
  indice: number;
  total: number;
  /** Hora del último formulario llegado. */
  hora: string;
  onAlternar: () => void;
  onMover: (t: number) => void;
}) {
  return (
    <div className="mon-rgps-repro">
      <button
        type="button"
        data-estilo-propio
        className="mon-rgps-repro-boton"
        aria-label={reproduciendo ? "Pausar la jornada" : "Reproducir la jornada"}
        aria-pressed={reproduciendo}
        disabled={!total}
        onClick={onAlternar}
      >
        {reproduciendo ? <span className="mon-rgps-repro-pausa" aria-hidden="true"><i /><i /></span> : <Play size={14} aria-hidden="true" />}
      </button>
      <input
        className="mon-rgps-repro-deslizador"
        type="range"
        min={0}
        max={Math.max(1, total)}
        step={1}
        value={indice}
        aria-label="Formulario de la jornada"
        aria-valuetext={`${fmt(indice)} de ${fmt(total)}`}
        disabled={!total}
        onChange={(event) => onMover(Number(event.currentTarget.value) / Math.max(1, total))}
      />
      <output className="mon-rgps-repro-reloj" aria-live="off">
        {total ? `${fmt(indice)} de ${fmt(total)}${hora ? `, ${hora}` : ""}` : "Sin formularios"}
      </output>
      <span className="mon-rgps-repro-nota">Un paso por formulario, en orden de hora; el camino une solo los de la misma UMP.</span>
    </div>
  );
}
