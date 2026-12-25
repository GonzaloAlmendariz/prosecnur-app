// navegacionTerritorial.ts: las etapas y pestañas de la campaña territorial (ADR 0118 §4,
// ADR 0161), leídas del manifiesto `lib/modules.ts`, y la forma canónica de una dirección
// que llega incompleta, con los nombres de antes o con una pestaña de la otra variante.
//
// La dirección se resuelve en dos pasos. `resolverSeccionTerritorial` no conoce el envío: lleva
// cualquier dirección a una del juego completo (UMP y cuotas). `ajustarAlEnvio` la lleva después a
// la pestaña equivalente del envío leído, porque una muestra por cuotas no tiene Ficha por UMP y
// una por UMP no tiene Zonas y cuotas.

import type { TipoDeEnvio } from "../../../api/materialTerritorial";
import { PROSECNUR_MODULES, type ProsecnurNavigationLeafMeta } from "../../../lib/modules";
import { resolverEtapa, type DestinoDeEtapa, type Etapa, type ReglasDeEtapas } from "../campanas/etapas";

export type SeccionTerritorial = Etapa;

const MODO = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "territorial");

/** Las etapas del modo, en el orden del manifiesto. */
export const SECCIONES_TERRITORIALES = MODO?.sections ?? [];

/** Todas las pestañas de cada etapa (ADR 0161), de las dos variantes, en el orden del manifiesto. */
export const PESTANAS_TERRITORIALES: Readonly<Record<SeccionTerritorial, readonly string[]>> = {
  preparacion: ["manzanas", "zonas", "ficha", "zona", "ruteo", "consolidados", "conteo", "codigos", "credenciales"],
  revision: ["hojas"],
  salida: ["paquetes", "plan"],
  seguimiento: ["reemplazos"],
  cierre: ["traspaso"],
};

export type DestinoTerritorial = DestinoDeEtapa;

const MANZANAS: DestinoTerritorial = { seccion: "preparacion", pestana: "manzanas" };
const FICHA: DestinoTerritorial = { seccion: "preparacion", pestana: "ficha" };
const PAQUETES: DestinoTerritorial = { seccion: "salida", pestana: "paquetes" };

/**
 * Las direcciones de antes (Unidades, Catálogo y Paquetes antes del ADR 0155; Origen, Material y Entrega antes
 * del ADR 0161). Se leen para que un enlace guardado siga abriendo la misma vista; nunca se escriben.
 */
const REGLAS: ReglasDeEtapas = {
  pestanas: PESTANAS_TERRITORIALES,
  inicial: MANZANAS,
  seccionesViejas: {
    unidades: MANZANAS,
    origen: MANZANAS,
    catalogo: FICHA,
    material: FICHA,
    paquetes: PAQUETES,
    entrega: PAQUETES,
  },
  pestanasViejas: {
    lista: MANZANAS,
    armado: PAQUETES,
    fichas: FICHA,
  },
  enSeccionVieja: {
    // En Catálogo, "zonas" era la hoja de zona, no Zonas y cuotas.
    catalogo: { zonas: { seccion: "preparacion", pestana: "zona" } },
  },
};

/** Sección y pestaña canónicas: un alias va a su vista de hoy; una desconocida, a la primera de su nivel. */
export function resolverSeccionTerritorial(seccion: string | null | undefined, pestana: string | null | undefined): DestinoTerritorial {
  return resolverEtapa(REGLAS, seccion, pestana);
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

export type EntradaDelRail = { key: string; label: string; icon: ProsecnurNavigationLeafMeta["icon"]; pestanas: readonly string[] };

/** Las entradas del rail: una por pestaña, y una sola para las que comparten entrada. */
export function entradasDelRail(tabs: readonly ProsecnurNavigationLeafMeta[]): EntradaDelRail[] {
  const salida: EntradaDelRail[] = [];
  for (const t of tabs) {
    const grupo = t.entradaDelRail ? salida.find((e) => e.key === t.entradaDelRail?.id) : undefined;
    if (grupo) { grupo.pestanas = [...grupo.pestanas, t.id]; continue; }
    salida.push({ key: t.entradaDelRail?.id ?? t.id, label: t.entradaDelRail?.label ?? t.label, icon: t.icon, pestanas: [t.id] });
  }
  return salida;
}

/**
 * Pestañas de una variante que, en la otra, tienen su equivalente en otra pestaña (o sección).
 * Lo que no figura cae en la primera pestaña de su sección en ese envío.
 */
const CONTEO: DestinoTerritorial = { seccion: "preparacion", pestana: "conteo" };

const EQUIVALENTE: Readonly<Record<TipoDeEnvio, Readonly<Record<string, DestinoTerritorial>>>> = {
  cuotas: {
    "preparacion/manzanas": { seccion: "preparacion", pestana: "zonas" },
    "preparacion/ficha": CONTEO,
    "preparacion/zona": CONTEO,
    "preparacion/ruteo": CONTEO,
    "preparacion/consolidados": CONTEO,
    // Por cuotas no hay reemplazos puntuales: el encuestador completa la cuota de su zona.
    "seguimiento/reemplazos": { seccion: "salida", pestana: "plan" },
  },
  ump: {
    "preparacion/zonas": MANZANAS,
    "preparacion/conteo": FICHA,
  },
};

/** La dirección canónica en el envío leído: una pestaña de la otra variante va a su equivalente. */
export function ajustarAlEnvio(destino: DestinoTerritorial, envio: TipoDeEnvio | null | undefined): DestinoTerritorial {
  if (!envio) return destino;
  const vigentes = pestanasDeLaSeccion(destino.seccion, envio).map((t) => t.id);
  if (vigentes.includes(destino.pestana)) return destino;
  const equivalente = EQUIVALENTE[envio][`${destino.seccion}/${destino.pestana}`];
  if (equivalente) return equivalente;
  if (vigentes[0]) return { seccion: destino.seccion, pestana: vigentes[0] };
  return envio === "cuotas" ? { seccion: "preparacion", pestana: "zonas" } : MANZANAS;
}
