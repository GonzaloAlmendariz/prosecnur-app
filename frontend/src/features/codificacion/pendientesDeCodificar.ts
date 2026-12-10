// Cuántas preguntas marcadas para codificar faltan, como las cuenta Codificar (`codificadas` de
// `CodificarWizard`). La barra de Procesamiento la lee para no marcar Codificación con ✓ mientras la pestaña dice
// "En curso" (mapa de módulos, 2026-12-10). Archivo chico y sin dependencias de Codificación: lo importa el shell.
// `null`: todavía no se contó en esta sesión (no se abrió Codificar); la barra se queda con lo del motor.

import { create } from "zustand";

type Pendientes = { faltan: number | null; poner: (faltan: number | null) => void };

export const usePendientesDeCodificar = create<Pendientes>((set) => ({
  faltan: null,
  poner: (faltan) => set({ faltan }),
}));
