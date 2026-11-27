/**
 * La señal de página uniforme, conectada a los stores: en qué páginas la cerró el analista (estado de la interfaz, dura
 * la sesión) y aplicar una de sus acciones en un solo paso de deshacer, dejando seleccionado el bloque que cambió.
 */

import { create } from "zustand";

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import type { VariableDeFuente } from "../../modelo/tipos";
import { aplicarAccion, type AccionDeComposicion } from "./modeloComposicion";

type EstadoDeComposicion = { cerradas: Readonly<Record<string, true>> };

export const useComposicion = create<EstadoDeComposicion>(() => ({ cerradas: {} }));

export function cerrarSenal(paginaId: string): void {
  useComposicion.setState((s) => ({ cerradas: { ...s.cerradas, [paginaId]: true } }));
}

export function reiniciarComposicion(): void {
  useComposicion.setState({ cerradas: {} });
}

export function aplicarAccionDeComposicion(paginaId: string, accion: AccionDeComposicion, variables: ReadonlyMap<string, VariableDeFuente>): void {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!doc) return;
  const antes = new Set(doc.paginas.find((p) => p.id === paginaId)?.bloques.map((b) => b.id));
  const siguiente = aplicarAccion(doc, paginaId, accion, variables);
  if (siguiente === doc) return;
  estado.editar(siguiente);
  // Con el documento en conflicto el store no acepta cambios: no se selecciona lo que no existe.
  if (useTableroStore.getState().documento !== siguiente) return;
  const cambiado = accion.clase === "seccion" ? siguiente.paginas.find((p) => p.id === paginaId)?.bloques.find((b) => !antes.has(b.id))?.id : accion.bloque;
  if (cambiado) useSeleccionStore.getState().seleccionar(cambiado);
}
