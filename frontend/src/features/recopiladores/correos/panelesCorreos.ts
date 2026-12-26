import type { PanelDeclarado } from "../../../lib/navegacion/paneles";

/**
 * Inspector del editor de correos (la campaña de correo abierta, ADR 0111 §3;
 * antes Catálogo › Correos, ADR 0110 §2).
 *
 * «Bloque» es el inspector por defecto y no escribe `panel`; las otras
 * vistas del inspector son enlazables: `?panel=correo-identidad`,
 * `?panel=correo-destinatarios`, `?panel=correo-revision` y
 * `?panel=correo-envios`.
 */
export const PANEL_CORREO_IDENTIDAD: PanelDeclarado = {
  id: "correo-identidad",
  label: "Identidad del correo",
  clase: "inspector",
};

export const PANEL_CORREO_DESTINATARIOS: PanelDeclarado = {
  id: "correo-destinatarios",
  label: "Destinatarios del correo",
  clase: "inspector",
};

export const PANEL_CORREO_REVISION: PanelDeclarado = {
  id: "correo-revision",
  label: "Revisión antes de exportar",
  clase: "inspector",
};

// `?panel=correo-campanas` («Gestionar campañas», E1h) se retiró con el ADR 0111:
// crear, duplicar, renombrar y borrar viven en la lista de campañas, y el
// enlace viejo aterriza en ella con «Nueva campaña» abierto (campanas/redirecciones.ts).

/**
 * Borrar una campaña de correo, en dos pasos (el segundo pide escribir su
 * nombre). Sobre la lista, `?panel=correo-campana-borrar&foco=correo.<id>`; en
 * la campaña abierta, `?campana=correo.<id>&panel=correo-campana-borrar`.
 */
export const PANEL_CORREO_CAMPANA_BORRAR: PanelDeclarado = {
  id: "correo-campana-borrar",
  label: "Borrar campaña de correo",
  clase: "dialogo",
};

/**
 * Envíos de la campaña (addendum E1k): la invitación y sus recordatorios, con
 * fecha, a quién, asunto y apertura propios. `?panel=correo-envios`; el envío
 * que se mira es estado de la vista (como escritorio/teléfono), no dirección.
 */
export const PANEL_CORREO_ENVIOS: PanelDeclarado = {
  id: "correo-envios",
  label: "Envíos de la campaña",
  clase: "inspector",
};

/** Las fechas de todos los envíos de una vez, en Preparación › Envíos: `?…&pestana=calendario&panel=correo-plan`. */
export const PANEL_CORREO_PLAN: PanelDeclarado = {
  id: "correo-plan",
  label: "Plan de envíos",
  clase: "dialogo",
};

/**
 * Importar un correo existente (addendum E1l): un HTML se lee como bloques,
 * con su informe, y crea una campaña o reemplaza la plantilla de la abierta.
 * `?panel=correo-importar`.
 */
export const PANEL_CORREO_IMPORTAR: PanelDeclarado = {
  id: "correo-importar",
  label: "Importar un correo existente",
  clase: "dialogo",
};

/**
 * «Aplicar a las campañas hermanas» (GOAL editor, L16): ver qué cambia en cada
 * una y aplicar. Sobre la lista, `?panel=correo-hermanas&foco=correo.<id>`; en
 * la campaña abierta, `?campana=correo.<id>&panel=correo-hermanas`.
 */
export const PANEL_CORREO_HERMANAS: PanelDeclarado = {
  id: "correo-hermanas",
  label: "Aplicar a las campañas hermanas",
  clase: "dialogo",
};

export const PANELES_CORREOS = [
  PANEL_CORREO_IDENTIDAD,
  PANEL_CORREO_DESTINATARIOS,
  PANEL_CORREO_REVISION,
  PANEL_CORREO_ENVIOS,
  PANEL_CORREO_PLAN,
  PANEL_CORREO_CAMPANA_BORRAR,
  PANEL_CORREO_IMPORTAR,
  PANEL_CORREO_HERMANAS,
] as const;
