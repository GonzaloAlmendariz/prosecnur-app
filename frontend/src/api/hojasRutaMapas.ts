import { apiFetch, handle, headers } from "./core";

/** Cómo va la preparación de los mapas de unos distritos (`hojas_ruta_mapas_preparacion.R`). */
export type EstadoDeMapas = {
  /** Con manzanas, zonas y contexto listos: la ruta ya se puede dibujar. */
  listos: string[];
  /** Con las calles de la vista cercana también listas. */
  conCalles: string[];
  fallidos: string[];
  sinCalles: string[];
  pausada: boolean;
  trabajando: boolean;
};

const RUTA = "/api/hojas-ruta/mapas";

function leer(crudo: Record<string, unknown>): EstadoDeMapas {
  const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []);
  return {
    listos: lista(crudo.listos),
    conCalles: lista(crudo.con_calles),
    fallidos: lista(crudo.fallidos),
    sinCalles: lista(crudo.sin_calles),
    pausada: crudo.pausada === true,
    trabajando: crudo.trabajando === true,
  };
}

export async function apiEstadoDeMapas(ubigeos: readonly string[]): Promise<EstadoDeMapas> {
  return leer(await handle<Record<string, unknown>>(await apiFetch(`${RUTA}?ubigeos=${ubigeos.join(",")}`, { headers: headers() })));
}

/** Pone los distritos en la cola; `detalle` son los que se miran de cerca y pasan al frente con sus calles. */
export async function apiPrepararMapas(ubigeos: readonly string[], detalle: readonly string[], pausar = false): Promise<EstadoDeMapas> {
  return leer(await handle<Record<string, unknown>>(await apiFetch(RUTA, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ ubigeos, detalle, pausar }),
  })));
}
