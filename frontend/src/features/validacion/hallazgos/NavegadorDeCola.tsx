/**
 * El paso por la cola desde la cabecera del hallazgo (V-01 y V-04 de la
 * segunda pasada de Procesamiento). Con la mesa angosta (1024 de ventana) la
 * cola no tiene columna: "Cola" la abre como cajón sobre el hallazgo, y las
 * flechas pasan al anterior o al siguiente sin abrirla. Con la mesa ancha la
 * cola está a la vista y esta pieza no se dibuja (hallazgos.css).
 */
import { ChevronDown, ChevronUp, PanelLeftOpen } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";

export function NavegadorDeCola({
  idCola,
  abierta,
  onAlternar,
  porDecidir,
  onAnterior,
  onSiguiente,
}: {
  /** El id del cajón de la cola, para `aria-controls`. */
  idCola: string;
  abierta: boolean;
  onAlternar: () => void;
  porDecidir: number;
  /** `undefined` en el borde de la cola. */
  onAnterior?: () => void;
  onSiguiente?: () => void;
}) {
  return (
    <div className="pulso-hz-navegador">
      <PulsoButton
        variant="secondary"
        size="sm"
        className="pulso-hz-navegador-cola"
        aria-expanded={abierta}
        aria-controls={idCola}
        onClick={onAlternar}
      >
        <PanelLeftOpen size={14} aria-hidden="true" />
        Cola
        <span className="pulso-hz-navegador-n" aria-label={`${formatoConteo(porDecidir)} por decidir`}>{formatoConteo(porDecidir)}</span>
      </PulsoButton>
      <PulsoButton variant="icon" size="sm" aria-label="Hallazgo anterior" aria-keyshortcuts="K" title="Hallazgo anterior (K)" disabled={!onAnterior} onClick={onAnterior}>
        <ChevronUp size={14} aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" size="sm" aria-label="Hallazgo siguiente" aria-keyshortcuts="J" title="Hallazgo siguiente (J)" disabled={!onSiguiente} onClick={onSiguiente}>
        <ChevronDown size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}
