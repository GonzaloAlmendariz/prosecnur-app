/**
 * "Formato" en la barra del lienzo: abre la galería de formatos (`?panel=apariencia`) sin bajar hasta el final del
 * inspector. Suelta la selección, porque la galería ocupa la columna del inspector del tablero. Con la galería
 * abierta queda presionado y otro clic la cierra.
 */

import { PulsoButton } from "../../../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { Palette } from "../../../../../vendor/lucide-react";
import { PANEL_APARIENCIA } from "../../../panelesDashboard";
import { useSeleccionStore } from "../../estado/useSeleccionStore";

export function BotonFormato() {
  const panel = usePanelDireccionable(PANEL_APARIENCIA);
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-acomodar"
      aria-label="Formato del tablero"
      aria-pressed={panel.abierto}
      onClick={() => {
        if (panel.abierto) {
          panel.cerrar();
          return;
        }
        useSeleccionStore.getState().seleccionar(null);
        panel.abrir();
      }}
    >
      <Palette size={14} aria-hidden="true" />
      <span className="tablero-acomodar-texto">Formato</span>
    </PulsoButton>
  );
}
