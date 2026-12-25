// Lo que la campaña muestra de sus casos en varias pestañas: los cambios que el equipo todavía no recibió y las primeras
// filas del libro. Se relee con cada lectura de la campaña: subir otra base no cambia su revisión.

import { useEffect, useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { apiRevisionTelefonica, type CambiosSinEntregar, type FilaDelLibro } from "../../../api/materialTelefonicaCasos";

export type CasosDelLibro = {
  /** `null` si no hay nada por entregar, si todavía no se entregó la base o mientras se lee. */
  sinEntregar: CambiosSinEntregar | null;
  /** Vacía sin base o mientras se lee. */
  primeras: FilaDelLibro[];
};

const NADA: CasosDelLibro = { sinEntregar: null, primeras: [] };

export function useCasosDelLibro(config: ConfigTelefonica | null): CasosDelLibro {
  const [casos, setCasos] = useState<CasosDelLibro>(NADA);
  useEffect(() => {
    if (!config) return undefined;
    const ctl = new AbortController();
    // Sin esta lectura la pantalla funciona igual: los cambios solo se ofrecen cuando se pudieron contar.
    apiRevisionTelefonica(config.campaign_id, ctl.signal)
      .then((r) => setCasos({ sinEntregar: r.sinEntregar?.total ? r.sinEntregar : null, primeras: r.primeras }))
      .catch(() => { if (!ctl.signal.aborted) setCasos(NADA); });
    return () => ctl.abort();
  }, [config]);
  return casos;
}
