/**
 * Alias de la dirección de Recorridos (contrato de escenas, sección 5): `panel=maquetas` se retiró y se lee como
 * alias que abre la sección sin panel. No se escribe en navegación nueva. Lee y quita el panel con los ayudantes
 * de `lib/navegacion/paneles`, como cualquier otro panel.
 *
 * Archivo puro: lo prueba `direccionDeRecorridos.test.ts`.
 */

import { PANEL_MAQUETAS_RETIRADO } from "../../../../lib/navegacion/catalogos/dashboard";
import { panelAbiertoEn, searchSinPanel, type PanelDeclarado } from "../../../../lib/navegacion/paneles";
import { comoEnLaDireccion } from "../estado/useRecorridosStore";

/** El panel retirado, solo para reconocerlo en un enlace guardado (no se registra ni se abre). */
const RETIRADO: PanelDeclarado = { id: PANEL_MAQUETAS_RETIRADO, label: "Maquetas de escena", clase: "dialogo" };

/** La dirección sin el panel retirado, o `null` si no lo pedía (nada que reescribir). */
export function sinPanelRetirado(search: string): string | null {
  return panelAbiertoEn(search, RETIRADO) ? searchSinPanel(search, RETIRADO) : null;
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
