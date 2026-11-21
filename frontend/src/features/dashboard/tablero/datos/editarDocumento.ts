/**
 * Aplica una operación pura de `modelo/operaciones.ts` al documento abierto: deja un
 * paso de deshacer y entra al guardado por lotes. Las pestañas de Datos editan por aquí.
 */

import { useTableroStore } from "../estado/useTableroStore";
import type { Tablero } from "../modelo/tipos";

export function editarDocumento(cambiar: (documento: Tablero) => Tablero): void {
  const { documento, editar } = useTableroStore.getState();
  if (documento) editar(cambiar(documento));
}
