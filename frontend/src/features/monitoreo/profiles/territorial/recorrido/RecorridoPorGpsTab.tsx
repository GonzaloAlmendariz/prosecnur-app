import { memo, useMemo } from "react";
import { Map as MapaIcono, Table2 } from "../../../../../vendor/lucide-react";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { MapaDeCasos } from "../avance/MapaDeCasos";
import { avancePorZona, type AvancePorZona } from "../avance/porZonaModelo";
import { ZonasConEquipo } from "../avance/ZonasConEquipo";
import { RecorridoGps } from "./RecorridoGps";
import { PANEL_TABLA_DE_UMP } from "./TablaDeUmp";
import "./recorrido.css";

type Props = {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  onRecargar?: () => Promise<void> | void;
};

/**
 * Con envío por cuotas (ADR 0125 A1) no hay UMP ni manzanas: cada zona hace
 * de UMP. El mapa muestra los casos sobre las zonas y la tabla (`panel=tabla`,
 * la misma dirección que la Tabla de UMP) es la de zonas y equipo que antes
 * mostraba Avance › UMP.
 */
function RecorridoPorCuotas({ cuotas, validacion }: { cuotas: AvancePorZona; validacion: MonitoreoTerritorialDashboard | null }) {
  const tabla = usePanelDireccionable(PANEL_TABLA_DE_UMP);
  return (
    <div className="mon-rgps-cuotas">
      <div className="mon-rgps-cuotas-barra">
        <button type="button" data-estilo-propio className="mon-rgps-boton" aria-pressed={tabla.abierto} onClick={tabla.alternar}>
          {tabla.abierto ? <MapaIcono size={14} aria-hidden="true" /> : <Table2 size={14} aria-hidden="true" />}
          {tabla.abierto ? "Volver al mapa" : "Zonas y equipo"}
        </button>
      </div>
      {tabla.abierto ? <ZonasConEquipo cuotas={cuotas} /> : <MapaDeCasos cuotas={cuotas} validacion={validacion} />}
    </div>
  );
}

/** Avance › Recorrido por GPS. */
function RecorridoSegunEnvio({ avance, validacion, onRecargar }: Props) {
  const cuotas = useMemo(() => avancePorZona(avance?.cuotas), [avance]);
  return cuotas
    ? <RecorridoPorCuotas cuotas={cuotas} validacion={validacion} />
    : <RecorridoGps avance={avance} validacion={validacion} onRecargar={onRecargar} />;
}

export const RecorridoPorGpsTab = memo(RecorridoSegunEnvio);
