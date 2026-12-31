import { PulsoButton } from "../../../components/PulsoButton";
import { estudioActivo } from "../../../lib/estudioActivo";
import { leerRemitenteRecordado, type Remitente } from "./mailchimpPorApiModel";
import "../seguimiento/seguimiento.css";

/** El último remitente usado en este equipo, con el estudio del que viene. Se propone, nunca se aplica solo. */
export function RemitenteDeOtroEstudio({ deshabilitado, onUsar }: { deshabilitado?: boolean; onUsar: (r: Remitente) => void }) {
  const recordado = leerRemitenteRecordado();
  if (!recordado || (recordado.estudio.id && recordado.estudio.id === estudioActivo().id)) return null;
  const { from_name, reply_to } = recordado.remitente;
  return (
    <p className="rec-remitente-otro">
      <span>
        {recordado.estudio.nombre ? `Usado en ${recordado.estudio.nombre}` : "Usado antes en este equipo"}: {from_name}, {reply_to}
      </span>
      <PulsoButton variant="secondary" size="sm" disabled={deshabilitado} onClick={() => onUsar(recordado.remitente)}>
        Usar este remitente
      </PulsoButton>
    </p>
  );
}
