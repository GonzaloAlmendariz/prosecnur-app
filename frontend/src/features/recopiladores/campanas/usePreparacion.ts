// La preparación de las campañas (muestra, material, responsable, fecha y entrega) para la portada de Material. Al
// cambiar el registro se vuelve a leer sin vaciar lo que ya está en pantalla.

import { useEffect, useState } from "react";

import { apiPreparacionDeCampanas, type Preparacion } from "../../../api/materialPreparacion";

export type LecturaDePreparacion = { fase: "leyendo" | "lista" | "error"; datos: Preparacion | null };

export function usePreparacion(revision: string): LecturaDePreparacion {
  const [lectura, setLectura] = useState<LecturaDePreparacion>({ fase: "leyendo", datos: null });
  useEffect(() => {
    const ctl = new AbortController();
    apiPreparacionDeCampanas(ctl.signal)
      .then((datos) => setLectura({ fase: "lista", datos }))
      .catch(() => { if (!ctl.signal.aborted) setLectura({ fase: "error", datos: null }); });
    return () => ctl.abort();
  }, [revision]);
  return lectura;
}
