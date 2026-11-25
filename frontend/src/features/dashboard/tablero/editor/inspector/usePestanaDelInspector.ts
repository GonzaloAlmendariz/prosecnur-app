/**
 * Pestaña abierta del inspector de un bloque: Datos, Filtros, Formato o Interacción (E5, E13). Estado de la
 * interfaz, fuera del documento.
 *
 * API para quien abre el inspector desde fuera (el menú del bloque del lienzo,
 * carril A): `abrirPestanaDelInspector("formato")` después de seleccionar el
 * bloque. La pestaña elegida se conserva al pasar de un bloque a otro, como en
 * el prototipo aprobado.
 */

import { create } from "zustand";

export const PESTANAS_DEL_INSPECTOR = ["datos", "filtros", "formato", "interaccion"] as const;
export type PestanaDelInspector = (typeof PESTANAS_DEL_INSPECTOR)[number];

type Estado = { pestana: PestanaDelInspector; abrir: (p: PestanaDelInspector) => void; reiniciar: () => void };

export const usePestanaDelInspector = create<Estado>((set) => ({
  pestana: "datos",
  abrir: (pestana) => set({ pestana }),
  reiniciar: () => set({ pestana: "datos" }),
}));

/** Abre una pestaña del inspector del bloque seleccionado. */
export function abrirPestanaDelInspector(pestana: PestanaDelInspector): void {
  usePestanaDelInspector.getState().abrir(pestana);
}
