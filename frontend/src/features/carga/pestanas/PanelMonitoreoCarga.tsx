import type { ComponentProps } from "react";
import type { CargaMonitoreoHandoffStatus } from "../../../api/client";
import { CargaMonitoringDiscovery } from "../CargaMonitoringDiscovery";
import type { ProcessingSourcesProfile } from "../CargaSourcesModel";
import { TrasladoDeUnaFuente } from "./traslado/TrasladoDeUnaFuente";
import { TrasladoPorPublico } from "./traslado/TrasladoPorPublico";

export type PanelMonitoreoCargaProps = {
  sessionId: string | null;
  etiquetaRevisar: string;
  onDescubierto: ComponentProps<typeof CargaMonitoringDiscovery>["onDiscovered"];
  revisado: boolean;
  perfil: ProcessingSourcesProfile | null;
  onPromovido: ComponentProps<typeof TrasladoPorPublico>["onCreadas"];
  traspaso: CargaMonitoreoHandoffStatus | null;
  fuenteSeleccionada: string | null;
  ocupado: boolean;
  onFuente: (id: string) => void;
  onTraer: () => void;
  onSubirFormulario: (archivo: File) => void;
};

/** Origen Monitoreo: la lectura del corte y, después, lo que entra a la base y lo que queda fuera. */
export function PanelMonitoreoCarga({
  sessionId, etiquetaRevisar, onDescubierto, revisado, perfil, onPromovido,
  traspaso, fuenteSeleccionada, ocupado, onFuente, onTraer, onSubirFormulario,
}: PanelMonitoreoCargaProps) {
  return (
    <>
      <CargaMonitoringDiscovery key={sessionId ?? "no-session"} reviewLabel={etiquetaRevisar} onDiscovered={onDescubierto} />
      {revisado && traspaso && perfil === "multi_actor" ? (
        <TrasladoPorPublico sessionId={sessionId} estado={traspaso} onCreadas={onPromovido} />
      ) : null}
      {revisado && traspaso && (perfil === "telefonico" || perfil === "territorial" || perfil === "aulas") ? (
        <TrasladoDeUnaFuente
          estado={traspaso}
          fuenteId={fuenteSeleccionada}
          ocupado={ocupado}
          onFuente={onFuente}
          onTraer={onTraer}
          onSubirFormulario={onSubirFormulario}
        />
      ) : null}
    </>
  );
}
