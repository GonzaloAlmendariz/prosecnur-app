import { memo, useMemo } from "react";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { MapaDeCasos } from "../avance/MapaDeCasos";
import { avancePorZona } from "../avance/porZonaModelo";
import { RecorridoGps } from "./RecorridoGps";

type Props = {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  onRecargar?: () => Promise<void> | void;
};

/**
 * Avance › Recorrido por GPS. Con envío por cuotas (ADR 0125 A1) no hay UMP
 * ni manzanas: la pestaña sigue mostrando los casos sobre las zonas.
 */
function RecorridoSegunEnvio({ avance, validacion, onRecargar }: Props) {
  const cuotas = useMemo(() => avancePorZona(avance?.cuotas), [avance]);
  return cuotas ? <MapaDeCasos cuotas={cuotas} validacion={validacion} /> : <RecorridoGps avance={avance} validacion={validacion} onRecargar={onRecargar} />;
}

export const RecorridoPorGpsTab = memo(RecorridoSegunEnvio);
