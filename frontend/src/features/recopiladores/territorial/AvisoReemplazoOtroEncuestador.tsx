import { useEffect, useState } from "react";
import { AlertTriangle } from "../../../vendor/lucide-react";
import {
  apiMonitoreoTerritorialReemplazosConOtroEncuestador,
  type TerritorialReemplazoConOtroEncuestador,
} from "../../../api/client";
import { textoDeReemplazosConOtroEncuestador } from "./reemplazoOtroEncuestador";

/**
 * ADR 0149 §5: un reemplazo hereda al encuestador de su titular. Si la asignación le da otro, Material lo avisa junto a
 * la asignación (Monitoreo lo avisa en la fila de la UMP). Se relee al guardar la asignación.
 */
export function AvisoReemplazoOtroEncuestador({ revision }: { revision: number }) {
  const [avisos, setAvisos] = useState<TerritorialReemplazoConOtroEncuestador[]>([]);
  const [guardadas, setGuardadas] = useState(0);
  useEffect(() => {
    const alGuardar = () => setGuardadas((n) => n + 1);
    window.addEventListener("pulso:material-asignacion-guardada", alGuardar);
    return () => window.removeEventListener("pulso:material-asignacion-guardada", alGuardar);
  }, []);
  useEffect(() => {
    let cancelado = false;
    apiMonitoreoTerritorialReemplazosConOtroEncuestador()
      .then((lista) => { if (!cancelado) setAvisos(lista); })
      .catch(() => { if (!cancelado) setAvisos([]); });
    return () => { cancelado = true; };
  }, [revision, guardadas]);
  const texto = textoDeReemplazosConOtroEncuestador(avisos);
  if (!texto) return null;
  return (
    <p className="rec-asig-aviso" role="status">
      <AlertTriangle size={14} aria-hidden /> {texto}
    </p>
  );
}
