/**
 * Los hallazgos por caso de la última auditoría, para la lectura "Por caso".
 * Solo se piden mientras esa lectura está a la vista; `auditoria` es la marca
 * de la última auditoría (cambia al volver a auditar y se vuelve a pedir).
 */
import { useEffect, useState } from "react";
import { apiHallazgosPorCaso, type HallazgosPorCaso } from "../../../api/validacionPorCaso";

export type LecturaPorCaso =
  | { fase: "inactiva" }
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; datos: HallazgosPorCaso };

export function useHallazgosPorCaso(baseNombre: string | null, activa: boolean, auditoria: string | null, reintento = 0): LecturaPorCaso {
  const [lectura, setLectura] = useState<LecturaPorCaso>({ fase: "inactiva" });
  useEffect(() => {
    if (!activa) {
      setLectura({ fase: "inactiva" });
      return undefined;
    }
    const control = new AbortController();
    setLectura({ fase: "cargando" });
    apiHallazgosPorCaso(baseNombre, { signal: control.signal }).then(
      (datos) => { if (!control.signal.aborted) setLectura({ fase: "lista", datos }); },
      (e) => { if (!control.signal.aborted) setLectura({ fase: "error", mensaje: (e as Error).message }); },
    );
    return () => control.abort();
  }, [activa, auditoria, baseNombre, reintento]);
  return lectura;
}
