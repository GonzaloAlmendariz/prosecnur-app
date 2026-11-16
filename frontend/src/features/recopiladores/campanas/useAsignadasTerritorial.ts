// Lista de campañas: cuántas titulares de la campaña territorial tienen encuestador en la asignación guardada
// (Entrega). El registro de campañas no la trae; se lee aparte, sólo si hay campaña territorial y sólo con la
// lista a la vista. `null` mientras no se leyó o si falla: la tarjeta no pinta avance antes que un cero falso.

import { useEffect, useState } from "react";

import { apiMaterialTerritorialAsignacion } from "../../../api/materialTerritorial";
import { ID_CAMPANA_TERRITORIAL } from "./modeloRegistro";

export function useAsignadasTerritorial(hayTerritorial: boolean, conLista: boolean): number | null {
  const [asignadas, setAsignadas] = useState<number | null>(null);
  useEffect(() => {
    if (!hayTerritorial || !conLista) return;
    let vivo = true;
    apiMaterialTerritorialAsignacion(ID_CAMPANA_TERRITORIAL)
      .then((a) => {
        if (!vivo) return;
        const titulares = new Set(a.asignacion.filter((x) => x.codigo && x.role === "titular").map((x) => x.id_manzana));
        setAsignadas(titulares.size);
      })
      .catch(() => { if (vivo) setAsignadas(null); });
    return () => { vivo = false; };
  }, [hayTerritorial, conLista]);
  return asignadas;
}
