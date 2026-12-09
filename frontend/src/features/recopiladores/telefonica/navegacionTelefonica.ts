// navegacionTelefonica.ts: las secciones y pestañas de la campaña telefónica (P10,
// ADR 0155 §1 y §2), leídas del manifiesto `lib/modules.ts`, y la forma canónica de una
// dirección que llega incompleta o con los nombres de antes.

import { PROSECNUR_MODULES } from "../../../lib/modules";

export type SeccionTelefonica = "origen" | "material" | "entrega" | "supervision";

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "telefonica");

/** Las secciones del modo, en el orden del manifiesto. */
export const SECCIONES_TELEFONICAS = MODO?.sections ?? [];

export const PESTANAS_TELEFONICAS: Readonly<Record<SeccionTelefonica, readonly string[]>> = {
  origen: ["casos", "estados", "operadores"],
  material: ["plantilla", "guion"],
  entrega: ["asignacion", "traspaso"],
  supervision: ["cortes", "columnas"],
};

type Destino = { seccion: SeccionTelefonica; pestana: string };

/**
 * Las direcciones de antes del ADR 0155 (Casos › Configuración, Barrido › Plantilla y
 * Status, Entrega › Monitoreo). Se leen para que un enlace guardado siga abriendo la
 * misma vista; nunca se escriben.
 */
const ALIAS_DE_SECCION: Readonly<Record<string, Readonly<Record<string, Destino>> & { "": Destino }>> = {
  casos: {
    "": { seccion: "origen", pestana: "casos" },
    configuracion: { seccion: "origen", pestana: "casos" },
  },
  barrido: {
    "": { seccion: "material", pestana: "plantilla" },
    plantilla: { seccion: "material", pestana: "plantilla" },
    status: { seccion: "origen", pestana: "estados" },
  },
};

/** Pestañas viejas que, solas o dentro de una sección vigente, nombran una vista de hoy. */
const ALIAS_DE_PESTANA: Readonly<Record<string, Destino>> = {
  configuracion: { seccion: "origen", pestana: "casos" },
  monitoreo: { seccion: "entrega", pestana: "traspaso" },
};

function esSeccion(valor: string): valor is SeccionTelefonica {
  return Object.prototype.hasOwnProperty.call(PESTANAS_TELEFONICAS, valor);
}

/** Sección y pestaña canónicas: un alias va a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionTelefonica(seccion: string | null | undefined, pestana: string | null | undefined): Destino {
  const s = (seccion ?? "").trim().toLowerCase();
  const p = (pestana ?? "").trim().toLowerCase();
  const deSeccion = Object.prototype.hasOwnProperty.call(ALIAS_DE_SECCION, s) ? ALIAS_DE_SECCION[s] : null;
  if (deSeccion) return deSeccion[p] ?? deSeccion[""];
  if (esSeccion(s) && PESTANAS_TELEFONICAS[s].includes(p)) return { seccion: s, pestana: p };
  const dePestana = Object.prototype.hasOwnProperty.call(ALIAS_DE_PESTANA, p) ? ALIAS_DE_PESTANA[p] : null;
  if (dePestana && (!s || !esSeccion(s) || s === dePestana.seccion)) return dePestana;
  const sec: SeccionTelefonica = esSeccion(s) ? s : "origen";
  return { seccion: sec, pestana: PESTANAS_TELEFONICAS[sec][0] };
}
