// Correo > Entrega > Traspaso a Monitoreo (ADR 0155 §3): la tabla común del traspaso con las filas del correo, que
// salen de los envíos de la campaña abierta y de su seguimiento (lista importada y quién respondió). Un dato que no se
// pudo leer se pinta "Sin dato" con su causa; nunca se supone "Al día".

import { useEffect, useState } from "react";

import { apiSeguimiento } from "../../../api/mailSeguimiento";
import { Alert } from "../../../components/Alert";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";
import { TraspasoAMonitoreo } from "../campanas/TraspasoAMonitoreo";
import { A_MONITOREO_CORREO, PROPIO_CORREO, filasDelTraspasoCorreo, type LecturaDeRespuestas } from "../campanas/filasDelTraspaso";
import { programadosTrasElCierre } from "./estadoDelEnvio";
import { useCorreosStore } from "./store";
import { useEstadoDeLaRuta } from "./useEstadoDeLaRuta";

type Props = { campaignId: string; onListo?: (listo: boolean) => void };

export function TraspasoCorreo({ campaignId, onListo }: Props) {
  const sends = useCorreosStore((s) => s.campanas.find((c) => c.campaign_id === campaignId)?.sends);
  const [seguimiento, setSeguimiento] = useState<LecturaDeRespuestas>(null);

  const { estado: ruta } = useEstadoDeLaRuta(campaignId);
  const programados = ruta ? programadosTrasElCierre(ruta) : "";

  useEffect(() => {
    let vigente = true;
    apiSeguimiento()
      .then((e) => { if (vigente) setSeguimiento(e.campanas.find((c) => c.campaign_id === campaignId) ?? "otra-plataforma"); })
      .catch(() => { if (vigente) setSeguimiento("error"); });
    return () => { vigente = false; };
  }, [campaignId]);
  useEffect(() => { onListo?.(seguimiento !== null); }, [onListo, seguimiento]);
  useEffect(() => () => onListo?.(false), [onListo]);

  return (
    <TraspasoAMonitoreo
      modo="acreditacion"
      filas={filasDelTraspasoCorreo({ envios: sends?.length ?? 0, sinFecha: sends?.filter((e) => !e.date).length ?? 0, seguimiento })}
      propio={PROPIO_CORREO}
      accion={<AbrirEnModulo modulo="monitoreo" ruta={A_MONITOREO_CORREO} variant="primary" />}
      pie={seguimiento === null ? <CargaDeBloque label="Leyendo el seguimiento" /> : programados ? <Alert kind="warn">{programados}</Alert> : null}
    />
  );
}
