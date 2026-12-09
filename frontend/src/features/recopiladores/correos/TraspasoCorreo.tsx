// Correo > Entrega > Traspaso a Monitoreo (ADR 0155 §3): la tabla común del traspaso con las filas del correo, que
// salen de los envíos de las campañas y del seguimiento (listas importadas y quién respondió). Un dato que no se
// pudo leer se pinta "Sin dato" con su causa; nunca se supone "Al día".

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiSeguimiento, type CampanaSeguimiento } from "../../../api/mailSeguimiento";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { Activity } from "../../../vendor/lucide-react";
import { TraspasoAMonitoreo } from "../campanas/TraspasoAMonitoreo";
import { A_MONITOREO_CORREO, PROPIO_CORREO, filasDelTraspasoCorreo, type LecturaDeRespuestas } from "../campanas/filasDelTraspaso";
import { useCorreosStore } from "./store";

type Props = { onListo?: (listo: boolean) => void };

export function TraspasoCorreo({ onListo }: Props) {
  const navigate = useNavigate();
  const campanas = useCorreosStore((s) => s.campanas);
  const [seguimiento, setSeguimiento] = useState<LecturaDeRespuestas>(null);

  useEffect(() => {
    let vigente = true;
    apiSeguimiento()
      .then((e) => { if (vigente) setSeguimiento(e.campanas as readonly CampanaSeguimiento[]); })
      .catch(() => { if (vigente) setSeguimiento("error"); });
    return () => { vigente = false; };
  }, []);
  useEffect(() => { onListo?.(seguimiento !== null); }, [onListo, seguimiento]);
  useEffect(() => () => onListo?.(false), [onListo]);

  const envios = useMemo(
    () => campanas.map((c) => ({ campaign_id: c.campaign_id, envios: c.sends.length, sinFecha: c.sends.filter((e) => !e.date).length })),
    [campanas],
  );

  return (
    <TraspasoAMonitoreo
      modo="acreditacion"
      filas={filasDelTraspasoCorreo({ campanas: envios, seguimiento })}
      propio={PROPIO_CORREO}
      accion={<PulsoButton variant="primary" size="sm" onClick={() => navigate(A_MONITOREO_CORREO)}><Activity size={15} aria-hidden />Abrir Monitoreo</PulsoButton>}
      pie={seguimiento === null ? <CargaDeBloque label="Leyendo el seguimiento" /> : null}
    />
  );
}
