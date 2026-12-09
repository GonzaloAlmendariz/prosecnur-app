import type { PanelDeclarado } from "../../lib/navegacion/paneles";

/** Dashboard › Colores por lista: los colores de cada lista de opciones. `?panel=paletas`. */
export const PANEL_PALETAS: PanelDeclarado = {
  id: "paletas",
  label: "Paletas de colores por lista",
  clase: "dialogo",
};

/** Dashboard › Vista previa: las vistas guardadas del lector (ADR 0151, etapa E5). `?panel=vistas`. */
export const PANEL_VISTAS_TABLERO: PanelDeclarado = {
  id: "vistas",
  label: "Vistas guardadas del tablero",
  clase: "popover",
};

export const PANELES_DASHBOARD = [PANEL_PALETAS, PANEL_VISTAS_TABLERO] as const satisfies readonly PanelDeclarado[];
