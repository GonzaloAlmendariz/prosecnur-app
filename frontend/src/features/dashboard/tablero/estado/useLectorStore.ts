/**
 * Estado efímero del lector en la app: la categoría resaltada al pasar el puntero.
 *
 * El filtro activo NO vive aquí: es dirección (`filtro=`, `useAlcanceTablero`), para
 * que una vista con filtro se pueda enlazar y recargar. Las vistas guardadas llegan
 * en la etapa E5. Los bloques no leen este store: reciben el resaltado por props
 * (contrato `bloquesSinStore`).
 */

import { create } from "zustand";

import type { Resaltado } from "../modelo/contratoVista";

type LectorState = {
  resaltado: Resaltado;
  resaltar: (r: Resaltado) => void;
  reiniciar: () => void;
};

export const useLectorStore = create<LectorState>((set) => ({
  resaltado: null,
  resaltar: (resaltado) => set({ resaltado }),
  reiniciar: () => set({ resaltado: null }),
}));
