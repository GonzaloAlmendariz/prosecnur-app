/**
 * Estado de interfaz de la biblioteca que no es del documento: qué secciones del cuestionario están plegadas. Con
 * cientos de preguntas, plegar deja a la vista la lista de secciones.
 */

import { create } from "zustand";

type Estado = {
  plegadas: Readonly<Record<string, true>>;
  alternar: (seccion: string) => void;
  reiniciar: () => void;
};

export const useBibliotecaStore = create<Estado>((set) => ({
  plegadas: {},
  alternar: (seccion) =>
    set((s) => {
      const plegadas = { ...s.plegadas };
      if (plegadas[seccion]) delete plegadas[seccion];
      else plegadas[seccion] = true;
      return { plegadas };
    }),
  reiniciar: () => set({ plegadas: {} }),
}));
