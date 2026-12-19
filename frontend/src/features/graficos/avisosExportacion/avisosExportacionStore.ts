// Lo que dejó la última exportación (avisos del motor y láminas omitidas) y la validación previa (avisos antes de
// exportar). La página los guarda aquí; la pestaña Salida y el panel "Avisos del informe" los muestran: antes se pintaban
// como dos bloques fijos sobre el editor que empujaban todo hacia abajo (Gonzalo, 2026-10-14: "pensé que era un botón
// que se abría en el sidebar").
import { create } from "zustand";
import type { LaminaOmitida } from "../salida/omisionExportacion";

/** `informe` dice de qué informe es (sesión, alcance y base): otro informe no la muestra como suya. */
export type UltimaExportacion = { formato: "ppt" | "word"; laminas: number; omitidas: LaminaOmitida[]; informe: string };

type Estado = {
  motor: string[];
  previos: string[];
  /** La última exportación que terminó bien: qué salió y qué se omitió (G14). `null` hasta exportar en esta sesión. */
  ultima: UltimaExportacion | null;
  ponerMotor: (avisos: readonly string[]) => void;
  ponerPrevios: (avisos: readonly string[]) => void;
  ponerUltima: (ultima: UltimaExportacion | null) => void;
};

// Defensa: un aviso único de R llegaba como texto y `.filter` tumbaba la página entera; se conserva como un aviso.
function comoLista(avisos: readonly string[] | string | null | undefined): string[] {
  if (Array.isArray(avisos)) return avisos.filter(Boolean);
  return typeof avisos === "string" && avisos ? [avisos] : [];
}

export const useAvisosExportacion = create<Estado>((set) => ({
  motor: [],
  previos: [],
  ultima: null,
  ponerMotor: (avisos) => set({ motor: comoLista(avisos) }),
  ponerPrevios: (avisos) => set({ previos: comoLista(avisos) }),
  ponerUltima: (ultima) => set({ ultima }),
}));
