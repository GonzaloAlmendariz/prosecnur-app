/**
 * Estado efímero de Colores por lista: la lista abierta, la herramienta de la derecha, el alcance, la vista para
 * daltonismo y lo que se está armando en el generador y el degradado. Nada de esto va al documento: lo que se aplica
 * se escribe en `paletas` por `editarDocumento`.
 */

import { create } from "zustand";
import type { AlcanceDeColor } from "../../modelo/paletas";
import type { Degradado, VistaDeColor } from "./colorimetria";

export type HerramientaDeColor = "biblioteca" | "generador" | "degradado";

type ColoresState = {
  /** `list_name` abierta; `null` abre la primera. */
  elegida: string | null;
  herramienta: HerramientaDeColor;
  alcance: AlcanceDeColor;
  vista: VistaDeColor;
  /** Color base del generador; `null` toma el primer color de la lista. */
  base: string | null;
  /** Colores dominantes de la imagen cargada en el generador. */
  imagen: string[];
  /** Degradado en armado, de una lista; si es de otra, se parte de los colores de la abierta. */
  degradado: (Degradado & { lista: string }) | null;
  elegir: (lista: string) => void;
  usarHerramienta: (h: HerramientaDeColor) => void;
  ponerAlcance: (a: AlcanceDeColor) => void;
  ponerVista: (v: VistaDeColor) => void;
  ponerBase: (hex: string) => void;
  ponerImagen: (colores: string[]) => void;
  ponerDegradado: (d: Degradado & { lista: string }) => void;
};

export const useColoresStore = create<ColoresState>((set) => ({
  elegida: null,
  herramienta: "biblioteca",
  alcance: "lista",
  vista: "normal",
  base: null,
  imagen: [],
  degradado: null,
  elegir: (elegida) => set({ elegida }),
  usarHerramienta: (herramienta) => set({ herramienta }),
  ponerAlcance: (alcance) => set({ alcance }),
  ponerVista: (vista) => set({ vista }),
  ponerBase: (base) => set({ base }),
  ponerImagen: (imagen) => set({ imagen }),
  ponerDegradado: (degradado) => set({ degradado }),
}));
