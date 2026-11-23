/**
 * Alias de la dirección de Recorridos (contrato de escenas, sección 5): `panel=maquetas` se retiró y se lee como
 * alias que abre la sección sin panel. No se escribe en navegación nueva. Lee y quita el panel con los ayudantes
 * de `lib/navegacion/paneles`, como cualquier otro panel.
 *
 * Archivo puro: lo prueba `direccionDeRecorridos.test.ts`.
 */

import { PANEL_MAQUETAS_RETIRADO } from "../../../../lib/navegacion/catalogos/dashboard";
import { panelAbiertoEn, searchSinPanel, type PanelDeclarado } from "../../../../lib/navegacion/paneles";

/** El panel retirado, solo para reconocerlo en un enlace guardado (no se registra ni se abre). */
const RETIRADO: PanelDeclarado = { id: PANEL_MAQUETAS_RETIRADO, label: "Maquetas de lámina", clase: "dialogo" };

/** La dirección sin el panel retirado, o `null` si no lo pedía (nada que reescribir). */
export function sinPanelRetirado(search: string): string | null {
  return panelAbiertoEn(search, RETIRADO) ? searchSinPanel(search, RETIRADO) : null;
}
