import { MonitoreoWorkbenchRail, type MonitoreoWorkbenchRailTab } from "../../../components/MonitoreoWorkbenchRail";
import { TELEFONICO_WORKBENCH_VIEWS } from "../../../core/monitoreoRegistry";
import type { SeccionTelefonica } from "./direccionTelefonica";

/**
 * Rail de pestañas del telefónico: a toda altura, sólo íconos. El corte lo
 * dice la barra del modo; al pie del rail se repetía (N7, 09-12). Las pestañas ya vienen resueltas por
 * `pestanasDelRail`, que también publica la página para el inspector.
 */
export function RailTelefonico({
  seccion,
  pestana,
  pestanas,
  onCambioPestana,
}: {
  seccion: SeccionTelefonica;
  pestana: string;
  pestanas: readonly MonitoreoWorkbenchRailTab[];
  onCambioPestana: (pestana: string) => void;
}) {
  const definicion = TELEFONICO_WORKBENCH_VIEWS.find((item) => item.key === seccion) ?? TELEFONICO_WORKBENCH_VIEWS[0];
  return (
    <MonitoreoWorkbenchRail
      pestanaActiva={pestana}
      activeSection={definicion}
      seccionActiva={seccion}
      ariaLabel={`Pestañas de ${definicion.label}`}
      className="is-telefonico"
      iconOnlyTabs
      localTabs={pestanas}
      routeSectionLabel={definicion.label}
      routeShortLabel={definicion.label}
      onCambioPestana={(key) => onCambioPestana(key)}
    />
  );
}
