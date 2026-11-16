import { useEffect, useRef, type CSSProperties } from "react";
import { fmt } from "../../rotulos";
import { RITMO_DE_REPRODUCCION } from "./useReproduccion";

/** Duración de un paso de la reproducción: lo que tarda en llegar el formulario siguiente. */
export const PASO_DE_REPRODUCCION_MS = Math.round(1000 / RITMO_DE_REPRODUCCION);

/**
 * Cómo se mueve la perilla hacia el formulario `indice`:
 * - "paso": durante la reproducción avanza lineal durante un paso entero, así
 *   que de un formulario al siguiente se desliza sin detenerse;
 * - "rapido": al arrastrar, al pausar o al volver al principio llega en un
 *   instante, con salida suave.
 */
export function movimientoDeLaPerilla(reproduciendo: boolean, indice: number, previo: number): "paso" | "rapido" {
  return reproduciendo && indice >= previo ? "paso" : "rapido";
}

/**
 * Deslizador de la reproducción (Recorrido por GPS y GPS de la jornada). El
 * `input` nativo queda encima, transparente, para el teclado, el arrastre y el
 * lector de pantalla; lo que se ve es una pista con relleno y una perilla que
 * se deslizan con transición, en lugar de saltar de formulario en formulario.
 */
export function DeslizadorDeReproduccion({
  reproduciendo,
  indice,
  total,
  etiqueta,
  idNota,
  title,
  onMover,
}: {
  reproduciendo: boolean;
  indice: number;
  total: number;
  etiqueta: string;
  idNota?: string;
  title?: string;
  onMover: (t: number) => void;
}) {
  // El último índice pintado se guarda después de pintar, para que un render doble (modo estricto) lea el mismo.
  const previo = useRef(indice);
  const movimiento = movimientoDeLaPerilla(reproduciendo, indice, previo.current);
  useEffect(() => {
    previo.current = indice;
  }, [indice]);
  const avance = total ? Math.max(0, Math.min(1, indice / total)) : 0;
  const estilo = { "--avance": avance, "--paso": `${PASO_DE_REPRODUCCION_MS}ms` } as CSSProperties;
  return (
    <div className="mon-rgps-repro-pista" data-movimiento={movimiento} data-vacia={total ? undefined : ""} style={estilo}>
      <span className="mon-rgps-repro-carril" aria-hidden="true">
        <span className="mon-rgps-repro-relleno" />
      </span>
      <span className="mon-rgps-repro-perilla" aria-hidden="true" />
      <input
        className="mon-rgps-repro-deslizador"
        type="range"
        min={0}
        max={Math.max(1, total)}
        step={1}
        value={indice}
        aria-label={etiqueta}
        aria-valuetext={`${fmt(indice)} de ${fmt(total)}`}
        aria-describedby={idNota}
        title={title}
        disabled={!total}
        onChange={(event) => onMover(Number(event.currentTarget.value) / Math.max(1, total))}
      />
    </div>
  );
}
