// Los cambios de los casos que el equipo todavía no recibió. Se releen con cada lectura de la campaña: subir otra base no
// cambia su revisión.

import { useEffect, useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { apiRevisionTelefonica, type CambiosSinEntregar } from "../../../api/materialTelefonicaCasos";

/** `null` si no hay nada por entregar, si todavía no se entregó la base o mientras se lee. */
export function useSinEntregar(config: ConfigTelefonica | null): CambiosSinEntregar | null {
  const [cambios, setCambios] = useState<CambiosSinEntregar | null>(null);
  useEffect(() => {
    if (!config) return undefined;
    const ctl = new AbortController();
    // Sin esta lectura la pantalla funciona igual: los cambios solo se ofrecen cuando se pudieron contar.
    apiRevisionTelefonica(config.campaign_id, ctl.signal)
      .then((r) => setCambios(r.sinEntregar?.total ? r.sinEntregar : null))
      .catch(() => { if (!ctl.signal.aborted) setCambios(null); });
    return () => ctl.abort();
  }, [config]);
  return cambios;
}
