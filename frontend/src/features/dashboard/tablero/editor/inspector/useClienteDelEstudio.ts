import { useEffect, useState } from "react";
import { apiPlannerEstado } from "../../../../../api/planner";
import { EVENTO_ESTUDIO_DECLARADO } from "../../../../estudio/useEstudioDeclarado";

/**
 * El cliente que declara la Ficha del estudio (`estudio.cliente`, ADR 0124): es el "Por encargo de" de partida del
 * tablero. `""` mientras se lee, si la Ficha no lo declara o si no se puede leer. Se relee cuando la Ficha declara.
 */
export function useClienteDelEstudio(): string {
  const [cliente, setCliente] = useState("");
  useEffect(() => {
    let vivo = true;
    const leer = () => {
      apiPlannerEstado()
        .then((e) => { if (vivo) setCliente((e.planner?.estudio?.cliente ?? "").trim()); })
        .catch(() => { if (vivo) setCliente(""); });
    };
    leer();
    window.addEventListener(EVENTO_ESTUDIO_DECLARADO, leer);
    return () => { vivo = false; window.removeEventListener(EVENTO_ESTUDIO_DECLARADO, leer); };
  }, []);
  return cliente;
}
