import { useEffect, useState } from "react";

import { apiCuotasZonas, causaDelError, type VistaCuotas } from "../../../../api/cuotasDimensiones";

export type EstadoVistaCuotas = { vista: VistaCuotas | null; cargando: boolean; error: string | null };

/**
 * La vista previa canónica de las cuotas de la fase (`GET /api/hojas-ruta/cuotas/zonas`), la misma función que
 * arma el envío. Se vuelve a pedir cuando cambia `version` (la config guardada de la página): un cambio de N,
 * de distritos o de dimensiones cambia lo que se enviaría.
 */
export function useVistaCuotas(fase: string, version: unknown, activo = true): EstadoVistaCuotas {
  const [estado, setEstado] = useState<EstadoVistaCuotas>({ vista: null, cargando: activo, error: null });
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    apiCuotasZonas(fase)
      .then((vista) => vivo && setEstado({ vista, cargando: false, error: null }))
      .catch((err: unknown) => vivo && setEstado({ vista: null, cargando: false, error: causaDelError(err, "No se pudo leer la cuota de cada zona.") }));
    return () => {
      vivo = false;
    };
  }, [fase, version, activo]);
  return estado;
}
