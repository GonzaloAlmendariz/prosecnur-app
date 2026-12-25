// Los casos que cambiarían de operador con una asignación sin guardar. Cada edición cancela el cálculo anterior.

import { useEffect, useState } from "react";

import type { AsignacionTelefonica } from "../../../api/materialTelefonicaReparto";
import { apiRepartoPrevio, type RepartoPrevio } from "../../../api/materialTelefonicaRepartoVigente";
import { errorLegible } from "../../../components/entregables/generacionModelo";

export function useRepartoPrevio(campaignId: string, asignacion: AsignacionTelefonica | null): { previa: RepartoPrevio | null; error: string } {
  const [estado, setEstado] = useState<{ de: AsignacionTelefonica; previa: RepartoPrevio | null; error: string } | null>(null);
  useEffect(() => {
    if (!asignacion) return undefined;
    const ctl = new AbortController();
    apiRepartoPrevio(campaignId, { asignacion }, ctl.signal)
      .then((previa) => setEstado({ de: asignacion, previa, error: "" }))
      .catch((e: unknown) => {
        if (!ctl.signal.aborted) setEstado({ de: asignacion, previa: null, error: e instanceof Error ? errorLegible(e).causa : "No se pudo calcular el cambio." });
      });
    return () => ctl.abort();
  }, [asignacion, campaignId]);
  return asignacion && estado?.de === asignacion ? estado : { previa: null, error: "" };
}
