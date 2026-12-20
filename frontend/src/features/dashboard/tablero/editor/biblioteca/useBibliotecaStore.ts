/**
 * Estado de interfaz de la biblioteca que no es del documento: qué secciones del cuestionario están plegadas y qué
 * clases de pregunta se están filtrando. Con cientos de preguntas, plegar deja a la vista la lista de secciones.
 * Guarda también la pregunta elegida: un clic en una tarjeta solo la elige (decisión I6); se agrega con su botón o
 * arrastrándola.
 */

import { create } from "zustand";
import type { ClaseDePregunta } from "./clasesDePregunta";

/** La misma lista vacía siempre: quien la lee no se vuelve a pintar por una lista nueva igual de vacía. */
const SIN_CLASES: readonly ClaseDePregunta[] = [];

type Estado = {
  plegadas: Readonly<Record<string, true>>;
  /** Clases de pregunta que se listan; vacío: todas. Con varias, las preguntas de cualquiera de ellas. */
  clases: readonly ClaseDePregunta[];
  /** La pregunta elegida en la biblioteca (su variable), o ninguna. */
  elegida: string | null;
  /** Elige la pregunta o, si ya estaba elegida, la suelta. */
  elegir: (variable: string | null) => void;
  alternar: (seccion: string) => void;
  /** Pliega las secciones dadas (todas las de la lista). */
  plegarTodas: (secciones: readonly string[]) => void;
  desplegarTodas: () => void;
  /** Abre una sección: al saltar a ella desde el índice. */
  desplegar: (seccion: string) => void;
  /** Pone o quita una clase del filtro. */
  filtrar: (clase: ClaseDePregunta, si: boolean) => void;
  quitarFiltros: () => void;
  reiniciar: () => void;
};

export const useBibliotecaStore = create<Estado>((set) => ({
  plegadas: {},
  clases: SIN_CLASES,
  elegida: null,
  elegir: (variable) => set((s) => ({ elegida: variable !== null && s.elegida === variable ? null : variable })),
  alternar: (seccion) =>
    set((s) => {
      const plegadas = { ...s.plegadas };
      if (plegadas[seccion]) delete plegadas[seccion];
      else plegadas[seccion] = true;
      return { plegadas };
    }),
  plegarTodas: (secciones) => set({ plegadas: Object.fromEntries(secciones.map((s) => [s, true as const])) }),
  desplegarTodas: () => set({ plegadas: {} }),
  desplegar: (seccion) =>
    set((s) => {
      if (!s.plegadas[seccion]) return s;
      const plegadas = { ...s.plegadas };
      delete plegadas[seccion];
      return { plegadas };
    }),
  filtrar: (clase, si) =>
    set((s) => {
      const sin = s.clases.filter((c) => c !== clase);
      if (!si) return sin.length === s.clases.length ? s : { clases: sin.length ? sin : SIN_CLASES };
      return s.clases.includes(clase) ? s : { clases: [...sin, clase] };
    }),
  quitarFiltros: () => set({ clases: SIN_CLASES }),
  reiniciar: () => set({ plegadas: {}, clases: SIN_CLASES, elegida: null }),
}));
