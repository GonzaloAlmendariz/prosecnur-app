import type { PanelDeclarado } from "../../../lib/navegacion/paneles";

/** El id de «Nueva campaña»; vive aquí porque el manifiesto de navegación importa este archivo sin arrastrar modelos. */
export const PANEL_NUEVA_CAMPANA_ID = "nueva-campana";

/**
 * «Nueva campaña» sobre la lista (ADR 0111 §2): se elige el tipo y, para un
 * correo, su origen. `?panel=nueva-campana`. El viejo `?panel=correo-campanas`
 * aterriza aquí (`redirecciones.ts`).
 */
export const PANEL_NUEVA_CAMPANA: PanelDeclarado = {
  id: PANEL_NUEVA_CAMPANA_ID,
  label: "Nueva campaña",
  clase: "dialogo",
};

/**
 * Renombrar una campaña (y, en un correo, su actor y su plataforma).
 * `?panel=campana-renombrar&foco=<id de campaña>`.
 */
export const PANEL_RENOMBRAR_CAMPANA: PanelDeclarado = {
  id: "campana-renombrar",
  label: "Renombrar campaña",
  clase: "dialogo",
};

/**
 * Qué formulario de control se aplica en cada campaña (el uso se declara en Formularios).
 * `?panel=formularios-control` sobre la lista de campañas.
 */
export const PANEL_FORMULARIOS_CONTROL: PanelDeclarado = {
  id: "formularios-control",
  label: "Formularios de control",
  clase: "dialogo",
};

/**
 * Conciliar a mano las campañas de Mailchimp de un público con su plan (Plan del estudio).
 * `?panel=conciliar-mailchimp&foco=<público>` sobre la lista de campañas.
 */
export const PANEL_CONCILIAR_MAILCHIMP: PanelDeclarado = {
  id: "conciliar-mailchimp",
  label: "Conciliar con Mailchimp",
  clase: "dialogo",
};

export const PANELES_CAMPANAS = [PANEL_NUEVA_CAMPANA, PANEL_RENOMBRAR_CAMPANA, PANEL_FORMULARIOS_CONTROL, PANEL_CONCILIAR_MAILCHIMP] as const;
