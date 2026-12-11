import { useCallback, useMemo, useState } from "react";
import type { ControlPanel, PanelDeclarado } from "../../../../../lib/navegacion/paneles";

/**
 * Un panel abierto dentro de la vista, sin escribirlo en la dirección. Solo
 * para donde el `panel` de la dirección ya lo ocupa la vista misma: en el
 * multiactor, Supervisión es la sub-vista `panel=supervision` de Control ›
 * Calidad y abrir "Nueva ronda" por dirección la cerraba.
 */
export function usePanelEnLaVista(panel: PanelDeclarado): ControlPanel {
  const [abierto, setAbierto] = useState(false);
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);
  const alternar = useCallback(() => setAbierto((actual) => !actual), []);
  return useMemo(() => ({ abierto, abrir, cerrar, alternar, props: { "data-pulso-panel": panel.id } }), [abierto, abrir, cerrar, alternar, panel.id]);
}
