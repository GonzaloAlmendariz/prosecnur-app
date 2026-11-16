import { useState, type CSSProperties } from "react";
import { fmt } from "../../rotulos";
import { RITMO_DE_REPRODUCCION } from "./useReproduccion";

/** Duración de un paso de la reproducción: lo que tarda en llegar el formulario siguiente. */
export const PASO_DE_REPRODUCCION_MS = Math.round(1000 / RITMO_DE_REPRODUCCION);

/**
 * Cómo se mueve la perilla hacia el formulario `indice`:
 * - "paso": durante la reproducción avanza lineal durante un paso entero, así
 *   que de un formulario al siguiente se desliza sin detenerse. El último paso
 *   también: en el render en que llega al final la reproducción ya terminó
 *   (`reproduciendo` es falso), pero venía corriendo (`reproduciaAntes`) y
 *   avanza exactamente uno hasta el `total`;
 * - "rapido": al arrastrar, al pausar o al volver al principio llega en un
 *   instante, con salida suave.
 */
export function movimientoDeLaPerilla(
  reproduciendo: boolean,
  indice: number,
  previo: number,
  { reproduciaAntes = false, total }: { reproduciaAntes?: boolean; total?: number } = {},
): "paso" | "rapido" {
  if (reproduciendo) return indice >= previo ? "paso" : "rapido";
  const ultimoPaso = reproduciaAntes && total != null && indice === total && indice === previo + 1;
  return ultimoPaso ? "paso" : "rapido";
}

/** El movimiento decidido para un índice, con lo que se sabía al decidirlo. */
export type DecisionDePerilla = { indice: number; reproduciendo: boolean; movimiento: "paso" | "rapido" };

/**
 * El movimiento se decide una vez por cambio de índice (o al pausar o seguir
 * en el mismo índice) y se conserva en los renders siguientes con los mismos
 * datos. Recalcularlo en cada render contra el índice pintado antes fallaba en
 * el último paso: el render que llega a 11 decía "paso", pero el siguiente,
 * con el mismo 11 y el índice previo ya actualizado, decía "rapido" y la
 * perilla saltaba de 470.9 a 504 px.
 */
export function decidirMovimiento(previa: DecisionDePerilla | null, reproduciendo: boolean, indice: number, total: number): DecisionDePerilla {
  if (!previa) return { indice, reproduciendo, movimiento: movimientoDeLaPerilla(reproduciendo, indice, indice) };
  if (previa.indice === indice && previa.reproduciendo === reproduciendo) return previa;
  // El último paso que ya iba deslizándose termina igual aunque la pausa llegue en otro render.
  if (previa.indice === indice && !reproduciendo && indice === total && previa.movimiento === "paso") {
    return { indice, reproduciendo, movimiento: "paso" };
  }
  const movimiento = movimientoDeLaPerilla(reproduciendo, indice, previa.indice, { reproduciaAntes: previa.reproduciendo, total });
  return { indice, reproduciendo, movimiento };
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
  // Estado derivado de las props: la decisión cambia sólo cuando cambian el índice o la reproducción.
  const [decision, setDecision] = useState<DecisionDePerilla>(() => decidirMovimiento(null, reproduciendo, indice, total));
  const vigente = decidirMovimiento(decision, reproduciendo, indice, total);
  if (vigente !== decision) setDecision(vigente);
  const movimiento = vigente.movimiento;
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
