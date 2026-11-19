import { useEffect, useState } from "react";
import { apiMonitoreoEfectivaConteo, type ConteoDeEfectiva, type CriterioDeEfectiva } from "../../../../../api/monitoreoEfectivaConteo";

export type EstadoConteoDeEfectiva =
  | { estado: "sin-datos" }
  | { estado: "cargando"; previo: ConteoDeEfectiva | null }
  | { estado: "listo"; conteo: ConteoDeEfectiva }
  | { estado: "error"; mensaje: string };

/**
 * Pide el conteo del filtro de efectiva con los criterios del borrador, 300 ms después del último cambio.
 * `habilitado` en falso (sin fuentes de plataforma) no consulta: no hay respuestas que contar.
 */
export function useConteoDeEfectiva(criterios: CriterioDeEfectiva[], habilitado: boolean, corte: string): EstadoConteoDeEfectiva {
  const clave = JSON.stringify(criterios);
  const [estado, setEstado] = useState<EstadoConteoDeEfectiva>({ estado: "sin-datos" });

  useEffect(() => {
    if (!habilitado) {
      setEstado({ estado: "sin-datos" });
      return undefined;
    }
    const control = new AbortController();
    setEstado((actual) => ({ estado: "cargando", previo: actual.estado === "listo" ? actual.conteo : actual.estado === "cargando" ? actual.previo : null }));
    const temporizador = window.setTimeout(() => {
      apiMonitoreoEfectivaConteo(JSON.parse(clave) as CriterioDeEfectiva[], control.signal)
        .then((conteo) => setEstado({ estado: "listo", conteo }))
        .catch((error: unknown) => {
          if (control.signal.aborted) return;
          setEstado({ estado: "error", mensaje: error instanceof Error ? error.message : "No se pudo contar." });
        });
    }, 300);
    return () => {
      control.abort();
      window.clearTimeout(temporizador);
    };
  }, [clave, habilitado, corte]);

  return estado;
}
