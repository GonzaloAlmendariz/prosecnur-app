import type { CorteElegido } from "../../../../../api/monitoreoTelefonico";

/**
 * El corte de Material que nombra el `foco` de la dirección: `corte:<campaña>:<id>`. Así llega "Elegir los casos
 * en Monitoreo" desde el corte en Material de campo (recopiladores/telefonica/PasosDelCorte.tsx), y "Nueva ronda"
 * abre con ese corte elegido. null si el foco no nombra un corte.
 */
export function corteDelFoco(foco: string | null | undefined): CorteElegido | null {
  const m = /^corte:([^:]+):(.+)$/.exec(foco ?? "");
  return m ? { campana: m[1], id: m[2] } : null;
}
