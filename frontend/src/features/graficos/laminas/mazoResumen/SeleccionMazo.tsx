// La barra de elección del mazo «Resumen ejecutivo»: cuántas de las propuestas están elegidas (anunciado en vivo, para
// quien no ve los interruptores cambiar) y los dos atajos, «Elegir todas» y «Ninguna». El mazo arranca sin elegir.
// «Elegir todas» marca las que se dibujan solas; la que pide un dato se marca a mano (idsParaElegirTodas).

import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { textoElegidas } from "./modeloMazo";

type Props = {
  elegidas: number;
  total: number;
  /** Cuántas se dibujan solas: las que marca «Elegir todas». */
  completas: number;
  todasElegidas: boolean;
  onTodas: () => void;
  onNinguna: () => void;
};

export function SeleccionMazo({ elegidas, total, completas, todasElegidas, onTodas, onNinguna }: Props) {
  const quedanFuera = total - completas;
  return (
    <div className="pulso-f6-mazo-seleccion" role="group" aria-label="Elección de láminas"
      data-qa-geometry-group="graficos/f6-mazo-seleccion" data-qa-geometry-contract="intrinsic">
      <span className="pulso-f6-mazo-seleccion-conteo" aria-live="polite" data-qa-geometry-member>
        {textoElegidas(elegidas, total)}
      </span>
      <span className="pulso-f6-mazo-seleccion-acciones pulso-enlaces" data-qa-geometry-member>
        <PulsoButton variant="link" size="sm" onClick={onTodas} disabled={todasElegidas}
          title={quedanFuera > 0 ? (quedanFuera === 1 ? "La lámina que pide un dato se marca a mano" : `Las ${formatoConteo(quedanFuera)} láminas que piden un dato se marcan a mano`) : undefined}>
          Elegir todas
        </PulsoButton>
        <PulsoButton variant="link" size="sm" onClick={onNinguna} disabled={elegidas === 0}>Ninguna</PulsoButton>
      </span>
    </div>
  );
}
