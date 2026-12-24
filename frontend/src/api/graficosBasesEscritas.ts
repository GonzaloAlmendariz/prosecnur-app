// graficosBasesEscritas.ts: láminas cuya base escrita no es la de los casos de sus gráficos.
// Contrato: `POST /api/graficos/bases-escritas` (graficos_base_escrita_revision.R). Sólo lee: la corrección la hace el plan.

import type { Slide } from "./graficos";
import { apiFetch, handle, headers } from "./core";

export type BaseEscritaRevisada = {
  slideId: string;
  /** El texto tal como está en la lámina. */
  escrita: string;
  /** Casos de cada gráfico, de menor a mayor y sin repetir. */
  casos: number[];
  /** Texto corregido. Vacío: la base queda ligada a los datos. `null`: no hay una corrección única. */
  propuesta: string | null;
  /** Al ligarla a los datos, el pie nombra la base de cada gráfico porque no es la misma. */
  porGrafico: boolean;
};

export function normalizeBasesEscritas(raw: unknown): BaseEscritaRevisada[] {
  const lista = (raw as { laminas?: unknown } | null)?.laminas;
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((x) => {
    const r = (x ?? {}) as Record<string, unknown>;
    const casos = (Array.isArray(r.casos) ? r.casos : [r.casos]).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (typeof r.slide_id !== "string" || !r.slide_id || typeof r.escrita !== "string" || !casos.length) return [];
    return [{ slideId: r.slide_id, escrita: r.escrita, casos, propuesta: typeof r.propuesta === "string" ? r.propuesta : null, porGrafico: r.por_grafico === true }];
  });
}

export async function revisarBasesEscritas(slides: readonly Slide[], init?: Pick<RequestInit, "signal">): Promise<BaseEscritaRevisada[]> {
  const raw = await handle<unknown>(await apiFetch("/api/graficos/bases-escritas", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ slides }),
    signal: init?.signal,
  }));
  return normalizeBasesEscritas(raw);
}
