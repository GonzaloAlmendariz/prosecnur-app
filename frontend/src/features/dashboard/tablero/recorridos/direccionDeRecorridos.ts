/**
 * Alias de la dirección de Recorridos (contrato de escenas, sección 5): `panel=maquetas` se retiró y se lee como
 * alias que abre la sección sin panel; `panel=patron` (el desplegable del patrón de escena) pasó al formato del
 * recorrido y se lee como `panel=formato`. Ninguno se escribe en navegación nueva. Lee y quita el panel con los ayudantes
 * de `lib/navegacion/paneles`, como cualquier otro panel.
 *
 * Archivo puro: lo prueba `direccionDeRecorridos.test.ts`.
 */

import { PANEL_FORMATO_RECORRIDO, PANEL_MAQUETAS_RETIRADO, PANEL_PATRON_RETIRADO } from "../../../../lib/navegacion/catalogos/dashboard";
import { panelAbiertoEn, searchConPanel, searchSinPanel, type PanelDeclarado } from "../../../../lib/navegacion/paneles";
import { comoEnLaDireccion } from "../estado/useRecorridosStore";

/** El panel retirado, solo para reconocerlo en un enlace guardado (no se registra ni se abre). */
const RETIRADO: PanelDeclarado = { id: PANEL_MAQUETAS_RETIRADO, label: "Maquetas de escena", clase: "dialogo" };
const PATRON: PanelDeclarado = { id: PANEL_PATRON_RETIRADO, label: "Patrón de escena", clase: "popover" };

/**
 * La dirección sin el panel retirado (o con el formato en lugar del patrón), o `null` si no pedía ninguno de los dos
 * (nada que reescribir).
 */
export function sinPanelRetirado(search: string): string | null {
  if (panelAbiertoEn(search, RETIRADO)) return searchSinPanel(search, RETIRADO);
  if (panelAbiertoEn(search, PATRON)) return searchConPanel(searchSinPanel(search, PATRON), PANEL_FORMATO_RECORRIDO);
  return null;
}

/**
 * ¿El `foco` de la dirección nombra una escena que el recorrido no tiene? Igual que una `pestana` que ya no existe, la
 * vista lo dice en vez de abrir otra escena en silencio. `vistas` son las escenas que la sesión ya mostró en ese
 * recorrido: si el foco era una de ellas, la borró un deshacer (de "Nueva escena", por ejemplo) y no es un enlace
 * viejo, así que no se avisa.
 */
export function focoRetirado(foco: string | null | undefined, pasos: readonly { id: string }[], vistas: ReadonlySet<string>): boolean {
  if (!foco) return false;
  const pedido = comoEnLaDireccion(foco);
  if (pasos.some((p) => comoEnLaDireccion(p.id) === pedido)) return false;
  return !vistas.has(pedido);
}
