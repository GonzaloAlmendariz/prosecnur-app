// Material de campo > Correo > Seguimiento de una campaña: respuestas por día al último envío, junto al siguiente.
//
// Solo informa: la fecha se cambia en Envíos. Sin suficientes respuestas o sin otro envío pendiente no aparece
// (reglas en api/R/collection_mail_momento.R).

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiMomentoDelEnvio, type MomentoDelEnvio as Momento } from "../../../api/mailMomento";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaConHora, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { CalendarClock } from "../../../vendor/lucide-react";
import { diaDeLaBarra, llegaronEn, separacion } from "./modeloMomento";
import "./momentoDelEnvio.css";

export function MomentoDelEnvio({ campaignId, hrefEnvios }: { campaignId: string; hrefEnvios: string }) {
  const navigate = useNavigate();
  const [momento, setMomento] = useState<Momento | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    setMomento(null);
    // Es un dato de apoyo: si no se pudo leer, la vista sigue sin él.
    apiMomentoDelEnvio(campaignId, ctrl.signal).then(setMomento, () => undefined);
    return () => ctrl.abort();
  }, [campaignId]);
  if (!momento) return null;

  const mayor = Math.max(...momento.dias.map((d) => d.n), 1);
  const { siguiente } = momento;
  return (
    <Panel
      className="rec-momento"
      aria-label={siguiente.label}
      title={<><CalendarClock size={16} aria-hidden /> {siguiente.label}</>}
      actions={<PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefEnvios)}>Abrir Envíos</PulsoButton>}
      data-qa-geometry-member
    >
      <div className="rec-momento-cuerpo">
        <figure className="rec-momento-figura">
          <figcaption>Respuestas por correo según el día</figcaption>
          <ol className="rec-momento-barras">
            {momento.dias.map((d) => (
              <li key={d.fecha}>
                <b>{formatoConteo(d.n)}</b>
                <span aria-hidden><i style={{ height: `${(100 * d.n) / mayor}%` }} /></span>
                <small>{diaDeLaBarra(d.fecha)}</small>
              </li>
            ))}
          </ol>
        </figure>
        <div className="rec-momento-texto">
          <p className="rec-momento-cifra">
            <strong>{formatoConteo(momento.en_primeros)} de {formatoConteo(momento.total)}</strong>
            {" "}{llegaronEn(momento)}
          </p>
          <dl>
            <dt>{momento.envio}</dt><dd>{fechaDia(momento.salida)}</dd>
            <dt>{siguiente.label}</dt><dd>{siguiente.fecha ? `${fechaDia(siguiente.fecha)}${separacion(momento)}` : "Sin fecha"}</dd>
            <dt>Lectura</dt><dd>{fechaConHora(momento.corte)}</dd>
          </dl>
        </div>
      </div>
    </Panel>
  );
}
