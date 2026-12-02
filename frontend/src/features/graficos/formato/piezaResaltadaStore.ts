// La pieza del formato que se resalta sobre el lienzo de la lámina (estado de la vista, efímero): la marca bajo el
// lienzo la pide al pasar el cursor o al enfocarla, y la fija con un clic; la capa sobre la hoja la dibuja.

import { create } from "zustand";

export type PiezaDelLienzo = "titulo" | "grafico" | "base" | "logos";

type Estado = {
  /** La que se ve al pasar el cursor o enfocar una marca. */
  paso: PiezaDelLienzo | null;
  /** La fijada con un clic: se queda hasta otro clic. */
  fijada: PiezaDelLienzo | null;
  pasar: (p: PiezaDelLienzo | null) => void;
  alternar: (p: PiezaDelLienzo) => void;
};

export const usePiezaResaltada = create<Estado>((set) => ({
  paso: null,
  fijada: null,
  pasar: (paso) => set({ paso }),
  alternar: (p) => set((s) => ({ fijada: s.fijada === p ? null : p })),
}));

/** La pieza que se ve: la del cursor o el foco manda sobre la fijada. */
export const piezaVisible = (s: Pick<Estado, "paso" | "fijada">): PiezaDelLienzo | null => s.paso ?? s.fijada;
