import { Play } from "../../../../../vendor/lucide-react";
import { fmt } from "../rotulos";
import { DeslizadorDeReproduccion } from "../recorrido/reproduccion/DeslizadorDeReproduccion";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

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
  const porCuotas = useEnvioPorCuotas();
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
      <DeslizadorDeReproduccion
        reproduciendo={reproduciendo}
        indice={indice}
        total={total}
        etiqueta="Formulario de la jornada"
        onMover={onMover}
      />
      <output className="mon-rgps-repro-reloj" aria-live="off">
        {total ? `${fmt(indice)} de ${fmt(total)}${hora ? `, ${hora}` : ""}` : "Sin formularios"}
      </output>
      <span className="mon-rgps-repro-nota">{porCuotas ? "Un paso por formulario, en orden de hora." : "Un paso por formulario, en orden de hora; el camino une solo los de la misma UMP."}</span>
    </div>
  );
}
