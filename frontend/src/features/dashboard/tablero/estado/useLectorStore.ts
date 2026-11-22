/**
 * Estado efímero del lector en la app: la categoría resaltada al pasar el puntero,
 * la que el lector fijó con un clic (E5, `lector/publicado/Resaltado.ts`) y la vista guardada
 * que abrió.
 *
 * El filtro activo NO vive aquí: es dirección (`filtro=`, `useAlcanceTablero`), para
 * que una vista con filtro se pueda enlazar y recargar. Los bloques no leen este
 * store: reciben el resaltado por props (contrato `bloquesSinStore`).
 */

import { create } from "zustand";

import type { Resaltado } from "../modelo/contratoVista";
import type { Fijado } from "../lector/publicado/Resaltado";

type LectorState = {
  /** Lo que resalta el puntero mientras pasa por una categoría. */
  resaltado: Resaltado;
  /** Lo que el lector fijó con un clic: resalta o, si el bloque lo declara, filtra a otros. */
  fijado: Fijado;
  vistaActiva: string | null;
  resaltar: (r: Resaltado) => void;
  fijar: (f: Fijado) => void;
  abrirVista: (id: string | null) => void;
  reiniciar: () => void;
};

export const useLectorStore = create<LectorState>((set) => ({
  resaltado: null,
  fijado: null,
  vistaActiva: null,
  resaltar: (resaltado) => set({ resaltado }),
  fijar: (fijado) => set({ fijado }),
  abrirVista: (vistaActiva) => set({ vistaActiva }),
  reiniciar: () => set({ resaltado: null, fijado: null, vistaActiva: null }),
}));
