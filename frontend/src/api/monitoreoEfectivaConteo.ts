// Conteo del filtro de efectiva (monitoreo telefónico, 19 nov 2026).
//
// GET /api/monitoreo/telefonico/efectiva/conteo?filters=<json> con los criterios del borrador. Es GET
// porque sólo lee: un POST bajo /api/monitoreo invalidaría la caché del estado en cada conteo. Devuelve la base
// (respuestas de plataforma del corte sin las de prueba) y, por criterio, cuántas lo cumplen solo y
// cuántas quedan al sumarlo a los anteriores con Y.

import { apiFetch, handle, headers } from "./core";

export type CriterioDeEfectiva = { variable: string; values: string[] };

export type ConteoDeCriterio = {
  variable: string;
  /** Respuestas de la base que cumplen este criterio por sí solo. */
  cumplen: number;
  /** Respuestas que cumplen este criterio y todos los anteriores. */
  quedan: number;
  /** Columna de la base con la que se resolvió la variable; vacía si no se encontró. */
  columna: string;
};

export type ConteoDeEfectiva = {
  base: number;
  efectivas: number;
  criterios: ConteoDeCriterio[];
};

function entero(valor: unknown): number {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function texto(valor: unknown): string {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

/** Normalizador defensivo: R puede entregar escalares como vectores de largo uno. */
export function normalizarConteoDeEfectiva(raw: unknown): ConteoDeEfectiva {
  const objeto = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const criterios = Array.isArray(objeto.criterios) ? objeto.criterios : [];
  return {
    base: entero(objeto.base),
    efectivas: entero(objeto.efectivas),
    criterios: criterios.map((item) => {
      const c = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      return { variable: texto(c.variable), cumplen: entero(c.cumplen), quedan: entero(c.quedan), columna: texto(c.columna) };
    }),
  };
}

export async function apiMonitoreoEfectivaConteo(filters: CriterioDeEfectiva[], signal?: AbortSignal): Promise<ConteoDeEfectiva> {
  const raw = await handle<unknown>(
    await apiFetch(`/api/monitoreo/telefonico/efectiva/conteo?filters=${encodeURIComponent(JSON.stringify(filters))}`, {
      headers: headers(),
      signal,
    }),
  );
  return normalizarConteoDeEfectiva(raw);
}
