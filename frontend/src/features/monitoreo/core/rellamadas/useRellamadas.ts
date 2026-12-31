import { useCallback, useEffect, useState } from "react";

import { apiGuardarRellamada, apiQuitarRellamada, apiRellamadas, type RellamadaCorregida } from "../../../../api/monitoreoRellamadas";
import { avisarConDeshacer } from "../../../../components/avisoConDeshacer";
import type { CasoDeCola } from "../colaDeInsistenciaModel";
import { filaDelCaso } from "./agenda";
import { ETIQUETA_DE_FRANJA, momentoDeLaFranja, type Franja } from "./momentoDeRellamada";

/** Las correcciones guardadas y cómo cambiarlas. Con `franja: null` vuelve a regir lo que dice la hoja. */
export function useRellamadas(ahora: Date) {
  const [corregidas, setCorregidas] = useState<readonly RellamadaCorregida[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    // Si no se pudieron leer, la agenda sale de la hoja y se puede corregir igual.
    apiRellamadas(ctrl.signal).then(setCorregidas, () => undefined);
    return () => ctrl.abort();
  }, []);
  const cambiar = useCallback(async (caso: CasoDeCola, franja: Franja | null) => {
    setError(null);
    try {
      if (franja == null) setCorregidas(await apiQuitarRellamada(caso.codigo));
      else {
        const momento = franja === "sin" ? { fecha: null, hora: null } : momentoDeLaFranja(franja, ahora);
        setCorregidas(await apiGuardarRellamada({ codigo: caso.codigo, fila: filaDelCaso(caso), ...momento }));
      }
      const previa = corregidas.find((r) => r.codigo === caso.codigo);
      const hecho = franja == null ? "vuelve al momento de la hoja" : franja === "sin" ? "sin momento" : ETIQUETA_DE_FRANJA[franja].toLowerCase();
      avisarConDeshacer(`Rellamada del caso ${caso.codigo}: ${hecho}`, async () =>
        setCorregidas(await (previa ? apiGuardarRellamada(previa) : apiQuitarRellamada(caso.codigo))));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No se pudo guardar el momento de la rellamada.");
    }
  }, [ahora, corregidas]);
  return { corregidas, cambiar, error };
}
