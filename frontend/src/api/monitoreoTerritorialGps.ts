// Medición de la distancia del GPS a la manzana (api/R/monitoreo_territorial_gps_sin_medir.R).

import { apiFetch, handle, headers } from "./core";

/** Descarta las distancias guardadas del corte: la próxima lectura del tablero las mide otra vez. */
export async function apiMonitoreoTerritorialMedirGps(fase: string): Promise<void> {
  const r = await apiFetch("/api/monitoreo/territorial/gps/medir", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ fase }),
  });
  await handle<{ ok: boolean }>(r);
}
