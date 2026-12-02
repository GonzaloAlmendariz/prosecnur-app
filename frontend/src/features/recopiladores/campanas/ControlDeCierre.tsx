// Cierre de la sección activa de una campaña (lo marca el analista, no el sistema). Vive en la zona de
// contexto de la barra de la campaña, junto a su menú; la lista de campañas pinta el check con este dato.

import { PulsoButton } from "../../../components/PulsoButton";
import { Check } from "../../../vendor/lucide-react";

export type ControlDeCierreProps = {
  /** Rótulo de la sección activa. */
  seccion: string;
  cerrada: boolean;
  ocupado?: boolean;
  onAlternar: () => void;
};

export function ControlDeCierre({ seccion, cerrada, ocupado = false, onAlternar }: ControlDeCierreProps) {
  return (
    <PulsoButton
      variant="ghost"
      size="sm"
      disabled={ocupado}
      aria-pressed={cerrada}
      ayuda={cerrada ? `Reabrir ${seccion}` : `Marcar ${seccion} como cerrada`}
      onClick={onAlternar}
    >
      {cerrada ? null : <Check size={14} aria-hidden />}
      {cerrada ? "Reabrir" : "Marcar como cerrada"}
    </PulsoButton>
  );
}
