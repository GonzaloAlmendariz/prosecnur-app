import { useEffect, useMemo, useState } from "react";
import { apiV2ExplorarDiferencias, type ExplorarDiferencias } from "../../../../api/validacion";

const SIN_CAMBIOS: ReadonlyMap<string, number> = new Map();

/** Cuántos valores cambió la limpieza en cada variable; vacío si la base no está cerrada o la lectura falla. */
export function useCambiosDeLaLimpieza(baseNombre: string | null, cierre: string | null): ReadonlyMap<string, number> {
  const [leido, setLeido] = useState<ExplorarDiferencias | null>(null);
  useEffect(() => {
    setLeido(null);
    if (!cierre) return;
    let vivo = true;
    apiV2ExplorarDiferencias(baseNombre)
      .then((d) => { if (vivo) setLeido(d); })
      .catch(() => { if (vivo) setLeido(null); });
    return () => { vivo = false; };
  }, [baseNombre, cierre]);
  return useMemo(
    () => (leido?.variables?.length ? new Map(leido.variables.map((v) => [v.variable, v.n_casos])) : SIN_CAMBIOS),
    [leido],
  );
}
