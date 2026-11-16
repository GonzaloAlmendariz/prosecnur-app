import { useId } from "react";
import { Play } from "../../../../../../vendor/lucide-react";
import { fmt } from "../../rotulos";
import { DeslizadorDeReproduccion } from "./DeslizadorDeReproduccion";

const NOTA = "Un paso por formulario, en orden de hora; el camino une los del mismo día.";

/**
 * Barra de la reproducción bajo el mapa: reproducir o pausar, el deslizador
 * (un paso por formulario) y dónde va ("3 de 11, 14/06, 16:58").
 */
export function BarraDeReproduccion({
  reproduciendo,
  indice,
  total,
  momento,
  onAlternar,
  onMover,
}: {
  reproduciendo: boolean;
  indice: number;
  total: number;
  /** "14/06, 16:58" del último formulario llegado. */
  momento: string;
  onAlternar: () => void;
  onMover: (t: number) => void;
}) {
  const idNota = useId();
  return (
    <div className="mon-rgps-repro">
      <button
        type="button"
        data-estilo-propio
        className="mon-rgps-repro-boton"
        aria-label={reproduciendo ? "Pausar el recorrido" : "Reproducir el recorrido"}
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
        etiqueta="Formulario del recorrido"
        idNota={idNota}
        title={NOTA}
        onMover={onMover}
      />
      <output className="mon-rgps-repro-reloj" aria-live="off">
        {total ? `${fmt(indice)} de ${fmt(total)}${momento ? `, ${momento}` : ""}` : "Sin formularios"}
      </output>
      {/* En ventanas bajas la nota se oculta (recorrido.css) y queda en el `title` del deslizador. */}
      <span id={idNota} className="mon-rgps-repro-nota">{NOTA}</span>
    </div>
  );
}
