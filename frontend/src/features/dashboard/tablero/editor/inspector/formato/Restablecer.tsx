/**
 * Restablecer una parte del formato (prototipo aprobado, `lado/03`): un botón con ícono en la cabecera de la sección
 * que devuelve sus ajustes a los de partida en un paso de deshacer. Se apaga si la parte ya está como de partida.
 */

import { PulsoButton } from "../../../../../../components/PulsoButton";
import { RotateCcw } from "../../../../../../vendor/lucide-react";

export function Restablecer({ parte, activo, alRestablecer }: { parte: string; activo: boolean; alRestablecer: () => void }) {
  return (
    <PulsoButton variant="icon" size="sm" aria-label={`Restablecer ${parte.toLowerCase()}`} ayuda={`Restablecer ${parte.toLowerCase()}`} disabled={!activo} onClick={alRestablecer}>
      <RotateCcw size={14} aria-hidden="true" />
    </PulsoButton>
  );
}
