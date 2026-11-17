// La cuota de la hoja de una UMP para la maqueta de su ficha (sección B). Se pide de a una UMP y se guarda por la
// sesión de la app: pasar de hoja en hoja no la vuelve a pedir. `undefined` mientras se lee; `null` si no hay cuota.

import { useEffect, useState } from "react";

import { apiMaterialTerritorialCuotaHoja, type CuotaDeHoja } from "../../../api/materialTerritorial";

const cache = new Map<string, Promise<CuotaDeHoja | null>>();

function pedir(campaignId: string, unitId: string): Promise<CuotaDeHoja | null> {
  const clave = `${campaignId}|${unitId}`;
  let p = cache.get(clave);
  if (!p) {
    p = apiMaterialTerritorialCuotaHoja(campaignId, unitId);
    p.catch(() => cache.delete(clave));
    cache.set(clave, p);
  }
  return p;
}

/** Vacía la caché al cambiar de proyecto o al reenviar la muestra. */
export function olvidarCuotasDeHoja() {
  cache.clear();
}

export function useCuotaDeHoja(campaignId: string, unitId: string): CuotaDeHoja | null | undefined {
  const [estado, setEstado] = useState<{ clave: string; cuota: CuotaDeHoja | null } | null>(null);
  const clave = `${campaignId}|${unitId}`;
  useEffect(() => {
    let vivo = true;
    pedir(campaignId, unitId).then(
      (cuota) => { if (vivo) setEstado({ clave, cuota }); },
      () => { if (vivo) setEstado({ clave, cuota: null }); },
    );
    return () => { vivo = false; };
  }, [campaignId, unitId, clave]);
  return estado && estado.clave === clave ? estado.cuota : undefined;
}
