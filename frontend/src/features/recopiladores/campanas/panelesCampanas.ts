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
 * Los canales de cada público por ronda (ADR 0161 §3): se declaran aquí y Monitoreo los lee.
 * `?panel=canales-publicos&foco=<id del público>` sobre la lista de campañas.
 */
export const PANEL_CANALES_PUBLICOS: PanelDeclarado = {
  id: "canales-publicos",
  label: "Canales por público",
  clase: "dialogo",
};

/**
 * El calendario de envíos de correo del estudio, con el calendario académico (ADR 0161 §2): es del estudio, no de
 * una campaña. `?panel=calendario-envios` sobre la lista; la vieja pestaña `entrega/cronograma` aterriza aquí.
 */
export const PANEL_CALENDARIO_ENVIOS: PanelDeclarado = {
  id: "calendario-envios",
  label: "Calendario de envíos",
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

/** Los sobres de cada campaña de correo, uno por envío. `?panel=envios-por-campana` sobre la lista de campañas. */
export const PANEL_ENVIOS_POR_CAMPANA: PanelDeclarado = {
  id: "envios-por-campana",
  label: "Envíos por campaña",
  clase: "dialogo",
};

/** Entregados, aperturas, clics y respuestas por envío. `?panel=rendimiento-por-envio` sobre la lista de campañas. */
export const PANEL_RENDIMIENTO_POR_ENVIO: PanelDeclarado = {
  id: "rendimiento-por-envio",
  label: "Rendimiento por envío",
  clase: "dialogo",
};

/**
 * Copiar de otro `.pulso` (o de otra campaña telefónica) guion, catálogos, códigos, fichas y correos (ADR 0167).
 * `?panel=traer-de-otro-estudio`, con `&foco=<pieza>` desde la pestaña de esa pieza. Sobre la lista o una campaña.
 */
export const PANEL_TRAER_DE_OTRO_ESTUDIO: PanelDeclarado = {
  id: "traer-de-otro-estudio",
  label: "Importar de otro estudio",
  clase: "dialogo",
};

export const PANELES_CAMPANAS = [PANEL_NUEVA_CAMPANA, PANEL_RENOMBRAR_CAMPANA, PANEL_FORMULARIOS_CONTROL, PANEL_CANALES_PUBLICOS, PANEL_CALENDARIO_ENVIOS, PANEL_CONCILIAR_MAILCHIMP, PANEL_ENVIOS_POR_CAMPANA, PANEL_RENDIMIENTO_POR_ENVIO, PANEL_TRAER_DE_OTRO_ESTUDIO] as const;
