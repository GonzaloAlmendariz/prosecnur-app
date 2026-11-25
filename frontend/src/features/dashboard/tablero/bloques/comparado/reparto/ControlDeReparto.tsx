/**
 * Control de tres pasos del reparto (prototipo `reparto.js`, `.rep-seg`): Gráfico, Ambos y Tabla, para la fila de
 * fichas del gráfico en foco. Marca el reparto pedido; si se pidió Ambos y en ese ancho no caben los dos, lo dice. Donde
 * el gráfico no tiene tabla al lado, los pasos quedan apagados con su causa.
 */

import { avisoDelReparto, NOMBRE_DEL_REPARTO, REPARTOS, type Reparto } from "./reparto";
import "./reparto.css";

export type ControlDeRepartoProps = {
  /** El reparto pedido (lo que marca el control). */
  pedido: Reparto;
  /** El que se ve, si difiere del pedido (Ambos que no cabe se ve como Gráfico). */
  visto?: Reparto;
  alElegir: (r: Reparto) => void;
  /** Por qué no se ofrece (`motivoSinReparto`); `null` si se ofrece. */
  motivo?: string | null;
};

export function ControlDeReparto({ pedido, visto = pedido, alElegir, motivo = null }: ControlDeRepartoProps) {
  const aviso = motivo ?? avisoDelReparto(pedido, visto);
  return (
    <div className="tb-reparto-seg" role="group" aria-label="Reparto entre gráfico y tabla" title={aviso ?? undefined} data-apagado={motivo ? "si" : undefined}>
      {REPARTOS.map((r) => (
        <button
          key={r}
          type="button"
          className="tb-reparto-paso"
          aria-pressed={!motivo && r === pedido}
          aria-disabled={motivo ? true : undefined}
          onClick={() => {
            if (!motivo) alElegir(r);
          }}
        >
          {NOMBRE_DEL_REPARTO[r]}
        </button>
      ))}
      {aviso ? <span className="tb-solo-lector">{aviso}</span> : null}
    </div>
  );
}
