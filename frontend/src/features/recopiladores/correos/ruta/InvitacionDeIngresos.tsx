// La invitación para quienes entraron a la lista cuando ya había salido: cuántas personas son y un borrador que solo
// reciben ellas. Va dentro de la fila de la invitación, porque es el mismo envío del plan.

import { useState } from "react";

import { apiInvitarIngresos, type EstadoDeLaRuta, type IngresosPorInvitar } from "../../../../api/mailchimpRuta";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ExternalLink, FilePen } from "../../../../vendor/lucide-react";
import { textoDeError } from "./useAccion";

type Props = { ingresos: IngresosPorInvitar; estado: EstadoDeLaRuta; bloqueado: string; onCambio: () => void };

const personas = (n: number) => `${formatoConteo(n)} ${n === 1 ? "persona" : "personas"}`;

/** Lo que pasa con esas personas, en una frase. */
export function textoDeIngresos({ personas: n, sin_borrador, borrador }: IngresosPorInvitar): string {
  const quienes = `${personas(n)} ${n === 1 ? "entró a la lista después y no recibió" : "entraron a la lista después y no recibieron"} la invitación.`;
  if (!borrador) return `${quienes} Su primer correo sería un recordatorio.`;
  const cuando = borrador.estado === "schedule" && borrador.send_time ? `programado para el ${fechaConHora(borrador.send_time)}` : `creado el ${fechaConHora(borrador.at)}`;
  return `${quienes} Su borrador, ${cuando}, ${sin_borrador ? `va a ${formatoConteo(borrador.personas)}` : "todavía no sale"}.`;
}

export function InvitacionDeIngresos({ ingresos, estado, bloqueado, onCambio }: Props) {
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState("");
  const crear = async () => {
    setCreando(true); setError("");
    try {
      await apiInvitarIngresos({ campaign_id: estado.campaign_id, list_id: estado.audiencia.list_id });
      onCambio();
    } catch (e) {
      setError(textoDeError(e, "No se pudo crear el borrador."));
    } finally {
      setCreando(false);
    }
  };
  const { borrador, sin_borrador: faltan } = ingresos;
  return (
    <div className="rec-ruta-ingresos" role="group" aria-label="Personas que entraron después de la invitación">
      <p className="rec-ruta-nota is-aviso">{textoDeIngresos(ingresos)}</p>
      <div className="rec-ruta-acciones">
        {faltan ? (
          <PulsoButton variant="primary" size="sm" disabled={Boolean(bloqueado) || creando} title={bloqueado || undefined} onClick={() => void crear()}>
            <FilePen size={14} aria-hidden /> {creando ? "Creando" : borrador ? `Sumar ${personas(faltan)} al borrador` : `Crear la invitación para ${personas(faltan)}`}
          </PulsoButton>
        ) : null}
        {borrador?.edit_url ? (
          <PulsoButtonEnlace variant="secondary" size="sm" href={borrador.edit_url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} aria-hidden /> Abrir en Mailchimp
          </PulsoButtonEnlace>
        ) : null}
      </div>
      {error ? <p className="rec-ruta-error" role="alert">{error}</p> : null}
    </div>
  );
}
