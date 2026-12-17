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

/**
 * Dashboard › Diseño › Formato del tablero: la galería de formatos, modo y paleta, en la columna del inspector y con
 * el lienzo a la vista como vista previa. `?panel=apariencia`.
 */
export const PANEL_APARIENCIA: PanelDeclarado = {
  id: "apariencia",
  label: "Formato del tablero",
  clase: "inspector",
};

export const PANELES_DASHBOARD = [PANEL_PALETAS, PANEL_VISTAS_TABLERO, PANEL_APARIENCIA] as const satisfies readonly PanelDeclarado[];
