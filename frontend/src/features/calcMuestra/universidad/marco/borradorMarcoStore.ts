import { create } from "zustand";
import type { CriteriosSeleccionMarco } from "../../../../api/client";
import type { BorradorConfig } from "./borradorConfigMarco";

/**
 * Borrador de "Cursos-horario: criterios + radiografía" fuera del componente.
 *
 * Los criterios, la composición, las facultades que participan, la jerarquía y
 * las particularidades esperan confirmación en un borrador. Vivía en el
 * `useState` de la pestaña y se perdía al cambiar de pestaña; aquí sobrevive
 * mientras la app esté abierta, ligado al marco en que se hizo (`clave`). Es
 * estado UI efímero (patrón `validacion/store.ts`): lo duro sigue en el
 * workspace y solo llega ahí al confirmar.
 */
export type BorradorMarcoGuardado = {
  /** Marco sobre el que se hizo el borrador; otro marco no lo hereda. */
  clave: string;
  borrador: CriteriosSeleccionMarco;
  pendientes: string[];
  borradorConfig: BorradorConfig;
};

type EstadoBorradorMarco = {
  guardado: BorradorMarcoGuardado | null;
  guardar: (guardado: BorradorMarcoGuardado | null) => void;
};

export const useBorradorMarcoStore = create<EstadoBorradorMarco>((set) => ({
  guardado: null,
  guardar: (guardado) => set({ guardado }),
}));

export function hayCambiosSinConfirmar(guardado: BorradorMarcoGuardado | null | undefined): boolean {
  return Boolean(guardado && guardado.pendientes.length > 0);
}

/** El borrador guardado para este marco, o null si es de otro o no hay. */
export function borradorParaMarco(clave: string): BorradorMarcoGuardado | null {
  const guardado = useBorradorMarcoStore.getState().guardado;
  return guardado && guardado.clave === clave ? guardado : null;
}

/*
 * Aviso del navegador al recargar o cerrar con cambios sin confirmar. El
 * listener se arma solo mientras hay cambios y se desarma al confirmarlos o
 * descartarlos; vive aquí y no en la pestaña para que también avise si el
 * usuario ya está en otra pestaña de la app.
 */
function avisarAlSalir(evento: BeforeUnloadEvent) {
  evento.preventDefault();
  // Chrome y Electron aún piden `returnValue` para mostrar el diálogo.
  evento.returnValue = "";
}

let avisoArmado = false;
function sincronizarAviso(guardado: BorradorMarcoGuardado | null) {
  if (typeof window === "undefined") return;
  const armar = hayCambiosSinConfirmar(guardado);
  if (armar === avisoArmado) return;
  if (armar) window.addEventListener("beforeunload", avisarAlSalir);
  else window.removeEventListener("beforeunload", avisarAlSalir);
  avisoArmado = armar;
}

useBorradorMarcoStore.subscribe((estado) => sincronizarAviso(estado.guardado));
