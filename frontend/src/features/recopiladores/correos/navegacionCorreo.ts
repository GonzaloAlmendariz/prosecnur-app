// navegacionCorreo.ts: las etapas y pestañas de la campaña de correo (ADR 0161), leídas del manifiesto
// `lib/modules.ts`, y la forma canónica de una dirección que llega incompleta o con los nombres de antes.
// Seguimiento obra sobre todas las campañas del estudio: con `campana` es una etapa más de la campaña; sin ella,
// la vista del estudio que resuelve `seguimiento/navegacionSeguimiento.ts`.

import { PROSECNUR_MODULES } from "../../../lib/modules";
import { resolverEtapa, type DestinoDeEtapa, type Etapa, type ReglasDeEtapas } from "../campanas/etapas";

export type SeccionCorreo = Etapa;

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "correo");

/** Las etapas del modo en el orden del manifiesto. */
export const SECCIONES_DEL_CORREO = MODO?.sections ?? [];

export const PESTANAS_DEL_CORREO_POR_SECCION: Readonly<Record<SeccionCorreo, readonly string[]>> = {
  preparacion: ["contactos", "reglas", "editor", "calendario"],
  revision: ["prueba", "aprobacion"],
  salida: ["mailchimp"],
  seguimiento: ["respondieron", "flujo", "horarios", "correo-personal"],
  cierre: ["traspaso"],
};

/** Todas las pestañas de la campaña, en orden. */
export const PESTANAS_DEL_CORREO: readonly string[] = Object.values(PESTANAS_DEL_CORREO_POR_SECCION).flat();

export const DESTINO_INICIAL_DEL_CORREO: DestinoDeEtapa = { seccion: "preparacion", pestana: "contactos" };

const EDITOR: DestinoDeEtapa = { seccion: "preparacion", pestana: "editor" };
const MAILCHIMP: DestinoDeEtapa = { seccion: "salida", pestana: "mailchimp" };

/**
 * Las direcciones de antes (la sección `correo` y Entrega › Audiencia antes del ADR 0155; Origen, Material y
 * Entrega antes del ADR 0161). Se leen para que un enlace guardado siga abriendo la misma vista; nunca se
 * escriben. Entrega › Cronograma del estudio pasó a la portada: lo resuelve `campanas/redirecciones.ts`.
 */
const REGLAS: ReglasDeEtapas = {
  pestanas: PESTANAS_DEL_CORREO_POR_SECCION,
  inicial: DESTINO_INICIAL_DEL_CORREO,
  seccionesViejas: {
    correo: EDITOR,
    origen: DESTINO_INICIAL_DEL_CORREO,
    material: EDITOR,
    entrega: MAILCHIMP,
  },
  pestanasViejas: {
    // Entrega › Audiencia de Mailchimp (2026-12-08) pasó a ser un paso del Envío por Mailchimp.
    audiencia: MAILCHIMP,
  },
};

/** Sección y pestaña canónicas: las secciones y pestañas viejas van a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionCorreo(seccion: string | null | undefined, pestana: string | null | undefined): DestinoDeEtapa {
  return resolverEtapa(REGLAS, seccion, pestana);
}
