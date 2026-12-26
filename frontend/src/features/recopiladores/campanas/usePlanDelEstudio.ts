// El plan del estudio (`GET campaigns/conjunto`), leído una vez para toda la portada: el calendario ubica sus fechas y
// los pendientes toman de aquí los públicos con envíos por emparejar. Sin campañas de correo no se lee.

import { mensajeDeError } from "../../../components/errorPresentation";
import { useCallback, useEffect, useState } from "react";

import { apiPlanDelEstudio, type PlanDelEstudio } from "../../../api/materialPlanDelEstudio";

export type LecturaDelPlan = { fase: "leyendo" } | { fase: "lista"; plan: PlanDelEstudio } | { fase: "error"; causa: string };

export function usePlanDelEstudio(revision: string, conCorreo: boolean): { lectura: LecturaDelPlan; fijar: (plan: PlanDelEstudio) => void } {
  const [lectura, setLectura] = useState<LecturaDelPlan>({ fase: "leyendo" });
  useEffect(() => {
    if (!conCorreo) return;
    const ctl = new AbortController();
    apiPlanDelEstudio(ctl.signal)
      .then((plan) => setLectura({ fase: "lista", plan }))
      .catch((e: unknown) => {
        if (!ctl.signal.aborted) setLectura({ fase: "error", causa: mensajeDeError(e, "No se pudo leer el plan del estudio.") });
      });
    return () => ctl.abort();
  }, [revision, conCorreo]);
  const fijar = useCallback((plan: PlanDelEstudio) => setLectura({ fase: "lista", plan }), []);
  return { lectura, fijar };
}
