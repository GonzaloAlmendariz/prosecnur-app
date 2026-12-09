// Paso 8 de Envío por Mailchimp: un borrador por envío (la invitación y cada recordatorio), creado en la audiencia
// con la etiqueta del público y el remitente del estudio. La app no envía ni programa (ADR 0110 §2): el borrador se
// abre en Mailchimp, se revisa y ahí se pulsa Send o Schedule. Al volver, el paso lee si quedó programado o enviado.

import { useState } from "react";

import { apiCrearBorrador } from "../../../../api/mailchimpSync";
import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { fechaConHora, fechaCorta } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ExternalLink, FilePen } from "../../../../vendor/lucide-react";
import { cargaVigente, envioEnCamino, remitenteListo, rotuloDelBorrador } from "./modeloRuta";
import { textoDeError } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoEnvios({ estado, onCambio }: Props) {
  const falta = !cargaVigente(estado) ? "Sube los contactos a Mailchimp (paso 7)."
    : !remitenteListo(estado) ? "Completa el remitente (paso 3)." : "";
  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Cada envío se crea como borrador en Mailchimp, dirigido a la etiqueta "{estado.etiqueta_publico}". La app no lo
        envía: ábrelo en Mailchimp, revísalo y pulsa Send, o Schedule para la fecha del envío.
      </p>
      {falta ? <p className="rec-ruta-nota">{falta}</p> : null}
      <ul className="rec-ruta-envios">
        {estado.envios.map((s) => (
          <FilaDeEnvio key={s.send_id} envio={s} estado={estado} bloqueado={falta} onCambio={onCambio} />
        ))}
      </ul>
    </div>
  );
}

function FilaDeEnvio({ envio, estado, bloqueado, onCambio }: { envio: EnvioDeLaRuta; estado: EstadoDeLaRuta; bloqueado: string; onCambio: () => void }) {
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState("");
  const b = envio.borrador;
  const st = b?.mailchimp?.estado ?? null;
  const vivo = b && st !== "borrado";
  const enCamino = envioEnCamino(envio);
  const recordatorio = envio.kind === "recordatorio";
  const sinRespuestas = recordatorio && estado.contactos.respondieron == null;
  const revisionPendiente = envio.revision != null && !envio.revision.listo;

  const crear = async () => {
    setCreando(true); setError("");
    try {
      await apiCrearBorrador({
        campaign_id: estado.campaign_id,
        send_id: envio.send_id,
        list_id: estado.audiencia.list_id,
        from_name: estado.remitente.from_name,
        reply_to: estado.remitente.reply_to,
        tag: estado.etiqueta_publico,
        exclude_tag: recordatorio ? estado.seguimiento.tag || "Respondió" : undefined,
      });
      onCambio();
    } catch (e) {
      setError(textoDeError(e, "No se pudo crear el borrador."));
    } finally {
      setCreando(false);
    }
  };

  const detalle = !b ? ""
    : st === "sent" ? `${b.mailchimp?.emails_sent != null ? `${formatoConteo(b.mailchimp.emails_sent)} correos, ` : ""}${b.mailchimp?.send_time ? fechaConHora(b.mailchimp.send_time) : ""}`
      : st === "schedule" && b.mailchimp?.send_time ? `Sale el ${fechaConHora(b.mailchimp.send_time)}`
        : st === "borrado" ? "Se borró en Mailchimp: créalo de nuevo."
          : `Creado ${fechaConHora(b.at)}${b.recipient_count != null ? `, ${formatoConteo(b.recipient_count)} destinatarios` : ""}`;

  return (
    <li className="rec-ruta-envio">
      <div className="rec-ruta-envio-cabeza">
        <span className="rec-ruta-envio-nombre">{envio.label}</span>
        {envio.date ? <span className="rec-ruta-envio-fecha">{fechaCorta(envio.date)}</span> : null}
        <span className={`rec-ruta-chip is-${!b ? "falta" : st === "sent" ? "hecho" : st === "borrado" ? "aviso" : "espera"}`}>
          {rotuloDelBorrador(envio)}
        </span>
      </div>
      {detalle ? <p className="rec-ruta-nota">{detalle}</p> : null}
      {revisionPendiente ? <p className="rec-ruta-nota">Este envío tiene puntos por corregir en la Revisión del editor.</p> : null}
      {sinRespuestas && !enCamino ? (
        <Alert kind="warn">
          Antes de crear este recordatorio, marca en Mailchimp a quienes ya respondieron (paso "Quién respondió"): si no,
          les llega también a ellos.
        </Alert>
      ) : null}
      <div className="rec-ruta-acciones">
        {!enCamino ? (
          <PulsoButton
            variant={vivo ? "secondary" : "primary"}
            size="sm"
            disabled={Boolean(bloqueado) || creando}
            title={bloqueado || undefined}
            onClick={() => void crear()}
          >
            <FilePen size={14} aria-hidden /> {creando ? "Creando" : vivo ? "Crear otro borrador" : "Crear el borrador"}
          </PulsoButton>
        ) : null}
        {vivo && b?.edit_url ? (
          <PulsoButtonEnlace variant="secondary" size="sm" href={b.edit_url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} aria-hidden /> Abrir en Mailchimp
          </PulsoButtonEnlace>
        ) : null}
      </div>
      {vivo && !enCamino && st === "save" ? (
        <p className="rec-ruta-nota">Crear otro deja el anterior en Mailchimp: bórralo allá si no lo usas.</p>
      ) : null}
      {error ? <p className="rec-ruta-error" role="alert">{error}</p> : null}
    </li>
  );
}
