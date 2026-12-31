// Analítica: la manzana o el aula de cada entrevista, traída de Monitoreo (api/R/conglomerado_desde_monitoreo.R).

import { apiFetch, handle, headers } from "./core";

export type OfertaDeConglomerado = { columna: string; casos: number; coinciden: number; conglomerados: number };

export type EstadoDelConglomerado = {
  base: string;
  /** La muestra es por manzanas o aulas y la base no trae la columna. */
  falta: boolean;
  /** Lo que Monitoreo tiene para esta base, traído o no; `null` si nada coincide. */
  oferta: OfertaDeConglomerado | null;
  traida: boolean;
};

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function normalizarConglomerado(x: unknown): EstadoDelConglomerado {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const f = (o.oferta && typeof o.oferta === "object" && !Array.isArray(o.oferta) ? o.oferta : {}) as Record<string, unknown>;
  const casos = numero(f.casos);
  const coinciden = numero(f.coinciden);
  const conglomerados = numero(f.conglomerados);
  return {
    base: typeof o.base === "string" ? o.base : "",
    falta: o.falta === true,
    traida: o.traida === true,
    oferta: typeof f.columna === "string" && casos !== null && coinciden !== null && conglomerados !== null
      ? { columna: f.columna, casos, coinciden, conglomerados } : null,
  };
}

export async function apiConglomeradoGet(): Promise<EstadoDelConglomerado> {
  return normalizarConglomerado(await handle(await apiFetch("/api/analitica/conglomerado", { headers: headers() })));
}

export async function apiConglomeradoDecidir(base: string, traer: boolean): Promise<EstadoDelConglomerado> {
  return normalizarConglomerado(await handle(await apiFetch("/api/analitica/conglomerado", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ base, traer }),
  })));
}
