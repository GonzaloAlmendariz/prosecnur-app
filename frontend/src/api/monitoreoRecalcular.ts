// monitoreoRecalcular.ts — Monitoreo › Actualizar › Recalcular.
//
// Recalcula el tablero con la configuración vigente sin leer las fuentes y
// limpia "Por recalcular". Si lo pendiente es un cambio de fuentes, el backend
// no lo limpia y responde `motivo: "fuentes"`: hace falta una lectura.

import { apiFetch, handle, headers } from "./core";
import { booleano, registro, texto } from "./normalizarR";

export type MotivoDeRecalcular = "configuracion" | "fuentes" | "al_dia";

export type MonitoreoRecalcularResultado = { recalculado: boolean; motivo: MotivoDeRecalcular };

export function normalizarRecalcular(raw: unknown): MonitoreoRecalcularResultado {
  const r = registro(raw);
  const motivo = texto(r.motivo);
  return {
    recalculado: booleano(r.recalculado),
    motivo: motivo === "fuentes" || motivo === "configuracion" ? motivo : "al_dia",
  };
}

export async function apiMonitoreoRecalcular(): Promise<MonitoreoRecalcularResultado> {
  const raw = await handle<unknown>(
    await apiFetch("/api/monitoreo/recalcular", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  );
  return normalizarRecalcular(raw);
}
