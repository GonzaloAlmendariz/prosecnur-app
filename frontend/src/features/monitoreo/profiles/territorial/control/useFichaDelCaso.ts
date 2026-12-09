import { useEffect } from "react";
import { usePanelDireccionable, type ControlPanel, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";

/**
 * La ficha del caso en Control › Bandeja es un panel de la pestaña: `panel=caso&foco=<clave>`. Al salir de la
 * pestaña con la barra, el panel y su `foco` se limpian como los demás paneles (`PANELES_SUPERPUESTOS` en
 * `direccionTerritorial.ts`); antes el caso viajaba solo en `foco` y se arrastraba a Insumos, Modelo y Avance (N7c).
 */
export const PANEL_CASO: PanelDeclarado = { id: "caso", label: "Ficha del caso", clase: "inspector", requiereElemento: true };

/**
 * ¿La dirección hay que pasarla a la forma nueva? Sí cuando `foco` nombra un caso de la lista y no hay ningún panel
 * abierto: es un enlace guardado (`foco=55d44a44`) o la vuelta de cerrar "Anular caso", que quita el panel.
 */
export function fichaSinPanel({ hayCaso, fichaAbierta, otroPanelAbierto }: { hayCaso: boolean; fichaAbierta: boolean; otroPanelAbierto: boolean }): boolean {
  return hayCaso && !fichaAbierta && !otroPanelAbierto;
}

/**
 * El panel de la ficha. La dirección vieja (`foco=55d44a44` sin panel) se sigue leyendo y se reescribe con `replace`
 * a `panel=caso&foco=55d44a44`, en la misma navegación que el foco (`escribirFoco`), para no tener dos escritores.
 */
export function useFichaDelCaso({
  foco,
  hayCaso,
  otroPanelAbierto,
  escribirFoco,
}: {
  foco: string | null;
  hayCaso: boolean;
  otroPanelAbierto: boolean;
  escribirFoco: (valor: string | null, destino?: { panel?: string | null }) => void;
}): ControlPanel {
  const ficha = usePanelDireccionable(PANEL_CASO);
  const reescribir = fichaSinPanel({ hayCaso, fichaAbierta: ficha.abierto, otroPanelAbierto });
  useEffect(() => {
    if (reescribir) escribirFoco(foco, { panel: PANEL_CASO.id });
  }, [escribirFoco, foco, reescribir]);
  return ficha;
}
