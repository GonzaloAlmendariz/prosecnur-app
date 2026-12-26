import { useCallback, useEffect, useState } from "react";
import { apiCargaCorteMonitoreo, type ComparacionConElCorte } from "../../../../api/cargaCorteMonitoreo";

export type CorteDeMonitoreoLeido = {
  /** `null` mientras no llega o si no se pudo leer. */
  comparacion: ComparacionConElCorte | null;
  comparando: boolean;
  error: string;
  /** Compara aunque tarde. */
  comparar: () => void;
  marcarMantenida: (base: string) => void;
};

/**
 * Las bases frente al corte vigente de Monitoreo. Se lee al abrir Bases y cuando cambian las bases (`version`). Es una
 * ayuda: si la primera lectura falla, la pestaña sigue igual y el bloque no aparece.
 */
export function useCorteDeMonitoreo(version: string, activo: boolean): CorteDeMonitoreoLeido {
  const [comparacion, setComparacion] = useState<ComparacionConElCorte | null>(null);
  const [comparando, setComparando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    setComparacion(null);
    setError("");
    apiCargaCorteMonitoreo()
      .then((c) => { if (vivo) setComparacion(c); })
      .catch(() => undefined);
    return () => { vivo = false; };
  }, [version, activo]);

  const comparar = useCallback(() => {
    setComparando(true);
    setError("");
    apiCargaCorteMonitoreo(true)
      .then(setComparacion)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo comparar."))
      .finally(() => setComparando(false));
  }, []);

  const marcarMantenida = useCallback((base: string) => {
    setComparacion((c) => c && { ...c, bases: c.bases.map((b) => (b.base === base ? { ...b, mantenida: true } : b)) });
  }, []);

  return { comparacion, comparando, error, comparar, marcarMantenida };
}
