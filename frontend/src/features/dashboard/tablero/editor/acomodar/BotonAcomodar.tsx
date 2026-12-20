/** "Acomodar" en la barra del lienzo, junto al zoom (prototipo, `.tb-acomodar`). Abre la vista previa. */

import { PulsoButton } from "../../../../../components/PulsoButton";
import { LayoutGrid } from "../../../../../vendor/lucide-react";
import type { Pagina } from "../../modelo/tipos";
import { proponerAcomodo, useAcomodo } from "./useAcomodo";
import "./acomodar.css";

export function BotonAcomodar({ pagina }: { pagina: Pagina }) {
  const abierta = useAcomodo((s) => s.previa !== null);
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-acomodar"
      aria-label="Acomodar"
      aria-pressed={abierta}
      disabled={pagina.bloques.length < 1}
      onClick={() => proponerAcomodo(pagina)}
    >
      <LayoutGrid size={14} aria-hidden="true" />
      <span className="tablero-acomodar-texto">Acomodar</span>
    </PulsoButton>
  );
}
