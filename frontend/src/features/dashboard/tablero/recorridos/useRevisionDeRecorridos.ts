/**
 * Avisos de cada paso de los recorridos guardados (contrato E7, 13.1). Se piden cuando
 * R guarda una revisión nueva del documento: la revisión mira lo guardado, no la copia
 * que se edita. Un fallo de la revisión no rompe el editor: se queda sin avisos.
 */

import { useEffect, useState } from "react";

import { apiTableroRecorridosRevision } from "../../../../api/dashboardTablero";
import { REVISION_VACIA, type RevisionDeRecorridos } from "../modelo/revisionDeRecorridos";
import type { Tablero } from "../modelo/tipos";

export function useRevisionDeRecorridos(guardado: Tablero | null): RevisionDeRecorridos {
  const [revision, setRevision] = useState<RevisionDeRecorridos>(REVISION_VACIA);
  const numero = guardado?.revision ?? null;
  const conRecorridos = (guardado?.recorridos.length ?? 0) > 0;
  useEffect(() => {
    if (numero === null || !conRecorridos) {
      setRevision(REVISION_VACIA);
      return undefined;
    }
    let vigente = true;
    apiTableroRecorridosRevision()
      .then((r) => {
        if (vigente) setRevision(r);
      })
      .catch(() => {
        if (vigente) setRevision(REVISION_VACIA);
      });
    return () => {
      vigente = false;
    };
  }, [numero, conRecorridos]);
  return revision;
}
