import type { PanelDeclarado } from "../../../../lib/navegacion/paneles";

/**
 * Elegir las variables de control del tablero (ADR 0112 §4). Se abre sobre la
 * pestaña Contactos: `?…&pestana=contactos&panel=contactos-variables`.
 */
export const PANEL_CONTACTOS_VARIABLES: PanelDeclarado = {
  id: "contactos-variables",
  label: "Variables de control",
  clase: "popover",
};

/** La ficha de una persona de la lista: `?…&pestana=contactos&panel=contacto&foco=<fila de la lista>`. */
export const PANEL_CONTACTO: PanelDeclarado = { id: "contacto", label: "Ficha de la persona", clase: "sideover", requiereElemento: true };
