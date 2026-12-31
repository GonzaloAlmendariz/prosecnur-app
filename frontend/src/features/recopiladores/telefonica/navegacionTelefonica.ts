// navegacionTelefonica.ts: las etapas y pestañas de la campaña telefónica (P10, ADR 0161), leídas del
// manifiesto `lib/modules.ts`, y la forma canónica de una dirección que llega incompleta o con los nombres
// de antes.

import { PROSECNUR_MODULES } from "../../../lib/modules";
import { resolverEtapa, type DestinoDeEtapa, type Etapa, type ReglasDeEtapas } from "../campanas/etapas";

export type SeccionTelefonica = Etapa;

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "telefonica");

/** Las etapas del modo, en el orden del manifiesto. */
export const SECCIONES_TELEFONICAS = MODO?.sections ?? [];

export const PESTANAS_TELEFONICAS: Readonly<Record<SeccionTelefonica, readonly string[]>> = {
  preparacion: ["casos", "operadores", "estados", "plantilla", "guion"],
  revision: ["comprobaciones"],
  salida: ["asignacion", "entrega"],
  seguimiento: ["cortes", "columnas"],
  cierre: ["traspaso"],
};

const CASOS: DestinoDeEtapa = { seccion: "preparacion", pestana: "casos" };
const PLANTILLA: DestinoDeEtapa = { seccion: "preparacion", pestana: "plantilla" };
const TRASPASO: DestinoDeEtapa = { seccion: "cierre", pestana: "traspaso" };

/**
 * Las direcciones de antes (Casos y Barrido antes del ADR 0155; Origen, Material, Entrega y Supervisión antes
 * del ADR 0161). Se leen para que un enlace guardado siga abriendo la misma vista; nunca se escriben.
 */
const REGLAS: ReglasDeEtapas = {
  pestanas: PESTANAS_TELEFONICAS,
  inicial: CASOS,
  seccionesViejas: {
    origen: CASOS,
    casos: CASOS,
    material: PLANTILLA,
    barrido: PLANTILLA,
    entrega: { seccion: "salida", pestana: "asignacion" },
    supervision: { seccion: "seguimiento", pestana: "cortes" },
  },
  pestanasViejas: {
    configuracion: CASOS,
    monitoreo: TRASPASO,
    status: { seccion: "preparacion", pestana: "estados" },
  },
};

/** Sección y pestaña canónicas: un alias va a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionTelefonica(seccion: string | null | undefined, pestana: string | null | undefined): DestinoDeEtapa {
  return resolverEtapa(REGLAS, seccion, pestana);
}
