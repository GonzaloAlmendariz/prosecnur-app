import type { PanelDeclarado } from "../../../../lib/navegacion/paneles";

/**
 * Datos › Histórico (ADR 0146): el asistente "Agregar estudio anterior", en
 * línea bajo la lista de estudios. Se abre con `?panel=agregar-estudio`.
 */
export const PANEL_AGREGAR_ESTUDIO: PanelDeclarado = {
  id: "agregar-estudio",
  label: "Agregar estudio anterior",
  clase: "inspector",
};
