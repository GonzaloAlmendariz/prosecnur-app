// "hace 2 min" del proyecto. Vive aparte para que MotivosSinGuardar no
// importe ProjectLifecycleDialog, que lo importa a él (ciclo). La forma es la
// común de la app (`lib/tiempoRelativo.ts`), la misma del Home.

import { haceCuanto } from "../../lib/tiempoRelativo";

export function projectRelTime(iso: string | null): string {
  if (!iso) return "nunca";
  return haceCuanto(iso) || "-";
}
