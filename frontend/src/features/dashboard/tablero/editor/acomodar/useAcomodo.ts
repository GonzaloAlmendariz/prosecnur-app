/**
 * Acomodar, conectado a los stores: propone (vista previa en el lienzo), aplica en un solo paso de deshacer o
 * cancela. La vista previa es estado de la interfaz; el documento no cambia hasta "Aplicar".
 */

import { create } from "zustand";

import { toast } from "../../../../../components/toasterStore";
import { DURACION_CON_ACCION } from "../../estado/avisos";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { fijarPosiciones } from "../../modelo/operaciones";
import type { Pagina } from "../../modelo/tipos";
import { acomodoDe, type Acomodo } from "./modeloAcomodo";

type EstadoDeAcomodo = {
  previa: (Acomodo & { paginaId: string }) | null;
};

export const useAcomodo = create<EstadoDeAcomodo>(() => ({ previa: null }));

/** El elemento que tenía el foco al abrir la vista previa: lo recupera al cerrarla. */
let focoPrevio: HTMLElement | null = null;

export function proponerAcomodo(pagina: Pagina): void {
  const acomodo = acomodoDe(pagina.bloques);
  if (!acomodo) {
    toast.info("Los bloques ya están acomodados");
    return;
  }
  focoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  useSeleccionStore.getState().seleccionar(null);
  useAcomodo.setState({ previa: { ...acomodo, paginaId: pagina.id } });
}

function cerrar(): void {
  useAcomodo.setState({ previa: null });
  const foco = focoPrevio;
  focoPrevio = null;
  if (foco?.isConnected) foco.focus();
}

export function cancelarAcomodo(): void {
  if (useAcomodo.getState().previa) cerrar();
}

export function aplicarAcomodo(): void {
  const previa = useAcomodo.getState().previa;
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!previa || !doc) return cerrar();
  const siguiente = fijarPosiciones(doc, previa.paginaId, previa.bloques);
  estado.editar(siguiente);
  cerrar();
  // Con el documento en conflicto el store no acepta cambios: no se anuncia lo que no pasó.
  if (useTableroStore.getState().documento !== siguiente) return;
  toast.info("Bloques acomodados", { accion: { label: "Deshacer", onSelect: () => useTableroStore.getState().deshacer() }, duracion: DURACION_CON_ACCION });
}
