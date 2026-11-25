/**
 * Zoom del lienzo: estado de la interfaz, no del documento. De partida, "Ajustar al ancho". Se recuerda mientras
 * dura la sesión del editor, igual en todas las páginas.
 */

import { create } from "zustand";

import { nivelSiguiente, type Zoom } from "./escala";

type EstadoDeZoom = Zoom & {
  ajustarAlAncho: () => void;
  paginaEntera: () => void;
  /** Acercar o alejar desde la escala que se ve ahora (en "ancho" o "página" no es un nivel fijo). */
  pasar: (actual: number, hacia: "mas" | "menos") => void;
};

export const useZoomDelLienzo = create<EstadoDeZoom>((set) => ({
  modo: "ancho",
  nivel: 1,
  ajustarAlAncho: () => set({ modo: "ancho" }),
  paginaEntera: () => set({ modo: "pagina" }),
  pasar: (actual, hacia) => {
    const nivel = nivelSiguiente(actual, hacia);
    if (nivel !== null) set({ modo: "nivel", nivel });
  },
}));
