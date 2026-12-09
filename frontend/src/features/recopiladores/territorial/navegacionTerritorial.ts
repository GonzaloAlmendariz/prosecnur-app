// navegacionTerritorial.ts: las secciones y pestañas de la campaña territorial (ADR 0118 §4,
// ADR 0155 §1), leídas del manifiesto `lib/modules.ts`, y la forma canónica de una dirección
// que llega incompleta, con los nombres de antes o con una pestaña de la otra variante.
//
// La dirección se resuelve en dos pasos. `resolverSeccionTerritorial` no conoce el envío: lleva
// cualquier dirección a una del juego completo (UMP y cuotas). `ajustarAlEnvio` la lleva después a
// la pestaña equivalente del envío leído, porque una muestra por cuotas no tiene Ficha por UMP y
// una por UMP no tiene Zonas y cuotas.

import type { TipoDeEnvio } from "../../../api/materialTerritorial";
import { PROSECNUR_MODULES, type ProsecnurNavigationLeafMeta } from "../../../lib/modules";

export type SeccionTerritorial = "origen" | "material" | "revision" | "entrega";

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "territorial");

/** Las secciones del modo, en el orden del manifiesto. */
export const SECCIONES_TERRITORIALES = MODO?.sections ?? [];

/** Todas las pestañas de cada sección, de las dos variantes, en el orden del manifiesto. */
export const PESTANAS_TERRITORIALES: Readonly<Record<SeccionTerritorial, readonly string[]>> = {
  origen: ["manzanas", "zonas"],
  material: ["ficha", "zona", "ruteo", "consolidados", "conteo", "codigos", "credenciales"],
  revision: ["hojas"],
  entrega: ["paquetes", "plan", "traspaso"],
};

export type DestinoTerritorial = { seccion: SeccionTerritorial; pestana: string };

const MANZANAS: DestinoTerritorial = { seccion: "origen", pestana: "manzanas" };
const PAQUETES: DestinoTerritorial = { seccion: "entrega", pestana: "paquetes" };

/**
 * Las direcciones de antes del ADR 0155 (Unidades, Catálogo, Paquetes y Entrega › Plan). Se leen
 * para que un enlace guardado siga abriendo la misma vista; nunca se escriben.
 */
const ALIAS_DE_SECCION: Readonly<Record<string, Readonly<Record<string, DestinoTerritorial>> & { "": DestinoTerritorial }>> = {
  unidades: { "": MANZANAS, lista: MANZANAS },
  catalogo: {
    "": { seccion: "material", pestana: "ficha" },
    fichas: { seccion: "material", pestana: "ficha" },
    zonas: { seccion: "material", pestana: "zona" },
    ruteo: { seccion: "material", pestana: "ruteo" },
    consolidados: { seccion: "material", pestana: "consolidados" },
    // Fue pestaña propia hasta el 16/11/2026 y vuelve a serlo con el ADR 0155.
    codigos: { seccion: "material", pestana: "codigos" },
  },
  paquetes: { "": PAQUETES, armado: PAQUETES },
};

/** Pestañas viejas que, solas o dentro de una sección vigente, nombran una vista de hoy. */
const ALIAS_DE_PESTANA: Readonly<Record<string, DestinoTerritorial>> = {
  lista: MANZANAS,
  armado: PAQUETES,
  fichas: { seccion: "material", pestana: "ficha" },
};

function propia(tabla: object, clave: string): boolean {
  return Object.prototype.hasOwnProperty.call(tabla, clave);
}

function esSeccion(valor: string): valor is SeccionTerritorial {
  return propia(PESTANAS_TERRITORIALES, valor);
}

/** Sección y pestaña canónicas: un alias va a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionTerritorial(seccion: string | null | undefined, pestana: string | null | undefined): DestinoTerritorial {
  const s = (seccion ?? "").trim().toLowerCase();
  const p = (pestana ?? "").trim().toLowerCase();
  if (propia(ALIAS_DE_SECCION, s)) {
    const tabla = ALIAS_DE_SECCION[s];
    return propia(tabla, p) ? tabla[p] : tabla[""];
  }
  if (esSeccion(s) && PESTANAS_TERRITORIALES[s].includes(p)) return { seccion: s, pestana: p };
  const dePestana = propia(ALIAS_DE_PESTANA, p) ? ALIAS_DE_PESTANA[p] : null;
  if (dePestana && (!s || !esSeccion(s) || s === dePestana.seccion)) return dePestana;
  const sec: SeccionTerritorial = esSeccion(s) ? s : "origen";
  return { seccion: sec, pestana: PESTANAS_TERRITORIALES[sec][0] };
}

/** ¿La pestaña existe en el envío? Sin envío leído, todas cuentan. */
export function pestanaDelEnvio(tab: Pick<ProsecnurNavigationLeafMeta, "variantes">, envio: TipoDeEnvio | null | undefined): boolean {
  return !envio || !tab.variantes || tab.variantes.includes(envio);
}

/** Las pestañas de una sección en el envío leído, con su rótulo del envío. */
export function pestanasDeLaSeccion(seccion: SeccionTerritorial, envio: TipoDeEnvio | null | undefined): ProsecnurNavigationLeafMeta[] {
  const tabs = SECCIONES_TERRITORIALES.find((s) => s.id === seccion)?.tabs ?? [];
  return tabs
    .filter((t) => pestanaDelEnvio(t, envio))
    .map((t) => ({ ...t, label: (envio && t.labelsPorVariante?.[envio]) || t.label }));
}

/**
 * Pestañas de una variante que, en la otra, tienen su equivalente en otra pestaña (o sección).
 * Lo que no figura cae en la primera pestaña de su sección en ese envío.
 */
const EQUIVALENTE: Readonly<Record<TipoDeEnvio, Readonly<Record<string, DestinoTerritorial>>>> = {
  cuotas: {
    "origen/manzanas": { seccion: "origen", pestana: "zonas" },
    // Lo que campo imprime en cuotas es la hoja de conteo: su paquete está en Revisión.
    "entrega/paquetes": { seccion: "revision", pestana: "hojas" },
  },
  ump: {
    "origen/zonas": MANZANAS,
  },
};

/** La dirección canónica en el envío leído: una pestaña de la otra variante va a su equivalente. */
export function ajustarAlEnvio(destino: DestinoTerritorial, envio: TipoDeEnvio | null | undefined): DestinoTerritorial {
  if (!envio) return destino;
  const vigentes = pestanasDeLaSeccion(destino.seccion, envio).map((t) => t.id);
  if (vigentes.includes(destino.pestana)) return destino;
  const equivalente = EQUIVALENTE[envio][`${destino.seccion}/${destino.pestana}`];
  if (equivalente) return equivalente;
  return { seccion: destino.seccion, pestana: vigentes[0] ?? PESTANAS_TERRITORIALES[destino.seccion][0] };
}
