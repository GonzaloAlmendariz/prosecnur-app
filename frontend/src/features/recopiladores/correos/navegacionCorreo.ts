// navegacionCorreo.ts: las secciones y pestañas de la campaña de correo (ADR 0155 §1), leídas del manifiesto
// `lib/modules.ts`, y la forma canónica de una dirección que llega incompleta o con los nombres de antes.
// Seguimiento no entra aquí: es del estudio entero y lo resuelve `seguimiento/navegacionSeguimiento.ts`.

import { PROSECNUR_MODULES } from "../../../lib/modules";

export type SeccionCorreo = "origen" | "material" | "revision" | "entrega";

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "correo");

/** Las secciones del modo en el orden del manifiesto, con Seguimiento al final. */
export const SECCIONES_DEL_CORREO = MODO?.sections ?? [];

export const PESTANAS_DEL_CORREO_POR_SECCION: Readonly<Record<SeccionCorreo, readonly string[]>> = {
  origen: ["contactos", "reglas"],
  material: ["editor"],
  revision: ["prueba", "aprobacion"],
  entrega: ["cronograma", "calendario", "mailchimp", "traspaso"],
};

/** Todas las pestañas de la campaña, en orden. */
export const PESTANAS_DEL_CORREO: readonly string[] = Object.values(PESTANAS_DEL_CORREO_POR_SECCION).flat();

type Destino = { seccion: SeccionCorreo; pestana: string };

/**
 * Las direcciones de antes del ADR 0155 (Correo › Editor y Correo › Contactos). Se leen para que un enlace
 * guardado siga abriendo la misma vista; nunca se escriben.
 */
const ALIAS_DE_PESTANA: Readonly<Record<string, Destino>> = {
  editor: { seccion: "material", pestana: "editor" },
  contactos: { seccion: "origen", pestana: "contactos" },
  // Entrega › Audiencia de Mailchimp (2026-12-08) pasó a ser el paso 2 de Entrega › Envío por Mailchimp.
  audiencia: { seccion: "entrega", pestana: "mailchimp" },
};

export const DESTINO_INICIAL_DEL_CORREO: Destino = { seccion: "material", pestana: "editor" };

function esSeccion(valor: string): valor is SeccionCorreo {
  return Object.prototype.hasOwnProperty.call(PESTANAS_DEL_CORREO_POR_SECCION, valor);
}

/** Sección y pestaña canónicas: la sección vieja `correo` y las pestañas viejas van a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionCorreo(seccion: string | null | undefined, pestana: string | null | undefined): Destino {
  const s = (seccion ?? "").trim().toLowerCase();
  const p = (pestana ?? "").trim().toLowerCase();
  if (esSeccion(s) && PESTANAS_DEL_CORREO_POR_SECCION[s].includes(p)) return { seccion: s, pestana: p };
  const vieja = Object.prototype.hasOwnProperty.call(ALIAS_DE_PESTANA, p) ? ALIAS_DE_PESTANA[p] : null;
  if (vieja && (!s || s === "correo" || !esSeccion(s) || s === vieja.seccion)) return vieja;
  if (esSeccion(s)) return { seccion: s, pestana: PESTANAS_DEL_CORREO_POR_SECCION[s][0] };
  return DESTINO_INICIAL_DEL_CORREO;
}
