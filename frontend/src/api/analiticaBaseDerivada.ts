// Qué base lee Analítica (D6 del ADR 0142): las mediciones ("") o la base panel ("panel").
// `POST /api/analitica/base-derivada` (router_analitica_base_derivada.R).

import { apiFetch, handle, headers } from "./core";

export type BaseDerivada = "" | "panel";

export async function apiAnaliticaBaseDerivadaElegir(base: BaseDerivada): Promise<BaseDerivada> {
  const r = await handle<{ ok: boolean; base?: string }>(
    await apiFetch("/api/analitica/base-derivada", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ base }),
    }),
  );
  return r.base === "panel" ? "panel" : "";
}
