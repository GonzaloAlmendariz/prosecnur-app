/**
 * Ancho de la Vista previa (auditoría del editor, E16; prototipo aprobado, `app.js`, selector "Ancho de pantalla"):
 * la página del lector como se ve en un escritorio, una tableta o un teléfono. Es estado de la interfaz, no del
 * documento: no se guarda ni va en la dirección.
 *
 * El ancho del marco y las columnas de la rejilla salen de las mismas reglas que usa el lector publicado
 * (`useAnchoDelTablero`): bajo `ANCHO_TABLETA` la rejilla pasa a 6 columnas y bajo `ANCHO_TELEFONO` a una. Los anchos
 * de tableta y teléfono son los del prototipo (768 y 390 px).
 *
 * El modelo es puro y lo prueba `anchoDeLaVistaPrevia.test.ts`; el store guarda la elección de la sesión.
 */

import { create } from "zustand";

import type { ColumnasDeRejilla } from "../modelo/contratoVista";
import { columnasPara } from "./useAnchoDelTablero";

export const ANCHOS_DE_LA_VISTA_PREVIA = ["escritorio", "tableta", "telefono"] as const;
export type AnchoDeLaVistaPrevia = (typeof ANCHOS_DE_LA_VISTA_PREVIA)[number];

export const NOMBRE_DEL_ANCHO: Readonly<Record<AnchoDeLaVistaPrevia, string>> = {
  escritorio: "Escritorio",
  tableta: "Tableta",
  telefono: "Teléfono",
};

/** Ancho del marco del lector en px; `null`: el ancho que deja la ventana. */
export const PIXELES_DEL_ANCHO: Readonly<Record<AnchoDeLaVistaPrevia, number | null>> = {
  escritorio: null,
  tableta: 768,
  telefono: 390,
};

/** Columnas de la rejilla con ese ancho: en escritorio, las de la ventana; en los otros, las de su ancho. */
export function columnasDelAncho(ancho: AnchoDeLaVistaPrevia, columnasDeLaVentana: ColumnasDeRejilla): ColumnasDeRejilla {
  const px = PIXELES_DEL_ANCHO[ancho];
  if (px === null) return columnasDeLaVentana;
  const delAncho = columnasPara(px);
  return delAncho < columnasDeLaVentana ? delAncho : columnasDeLaVentana;
}

type EstadoDelAncho = { ancho: AnchoDeLaVistaPrevia; elegir: (ancho: AnchoDeLaVistaPrevia) => void };

export const useAnchoDeLaVistaPrevia = create<EstadoDelAncho>((set) => ({
  ancho: "escritorio",
  elegir: (ancho) => set({ ancho }),
}));
