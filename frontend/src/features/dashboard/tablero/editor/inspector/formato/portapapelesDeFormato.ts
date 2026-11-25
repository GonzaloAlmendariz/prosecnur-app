/**
 * Formato copiado de un bloque, para pegarlo en otro (auditoría del editor, E9). Estado de la interfaz, fuera del
 * documento: no se guarda ni viaja al tablero publicado.
 */

import { create } from "zustand";
import type { ObjetoLibre } from "../../../modelo/tipos";

export type FormatoCopiado = { desde: string; aspecto: ObjetoLibre };

type Estado = { copia: FormatoCopiado | null; copiar: (c: FormatoCopiado) => void; olvidar: () => void };

export const usePortapapelesDeFormato = create<Estado>((set) => ({
  copia: null,
  copiar: (copia) => set({ copia }),
  olvidar: () => set({ copia: null }),
}));
