// Paso 8 de Envío por Mailchimp: un borrador por envío (la invitación y cada recordatorio), creado en la audiencia
// con la etiqueta del público y el remitente del estudio. La app no envía ni programa (ADR 0110 §2): el borrador se
// abre en Mailchimp, se revisa y ahí se pulsa Send o Schedule. Al volver, el paso lee si quedó programado o enviado.

import { useState } from "react";

import { apiCrearBorrador } from "../../../../api/mailchimpSync";
import type { EnvioDeLaRuta, EstadoDeLaRuta, RevisionDeMailchimp } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { ExternalLink, FilePen } from "../../../../vendor/lucide-react";
import { borradorConOtraEtiqueta, cargaVigente, destinatariosDelEnvio, detalleDelBorrador, envioEnCamino, remitenteListo, rotuloDelBorrador } from "./modeloRuta";
import { textoDeError } from "./useAccion";
import { paraActualizar, useQuienRespondioAlDia } from "../useQuienRespondioAlDia";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoEnvios({ estado, onCambio }: Props) {
  const falta = !cargaVigente(estado) ? "Sube los contactos a Mailchimp (paso 7)."
    : !remitenteListo(estado) ? "Completa el remitente (paso 3)." : "";
  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Cada envío de la campaña, la invitación y cada recordatorio, se crea como borrador en Mailchimp. La app no lo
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
  const [recuperado, setRecuperado] = useState(false);
  const b = envio.borrador;
  const st = b?.mailchimp?.estado ?? null;
  const vivo = b && st !== "borrado";
  const enCamino = envioEnCamino(envio);
  const destinatarios = destinatariosDelEnvio(estado, envio);
  const revisionPendiente = envio.revision != null && !envio.revision.listo;
  // D3 (decisión de Gonzalo del 2026-12-10): antes de crear el borrador de un recordatorio se vuelve a leer quién
  // respondió, para que la etiqueta que el envío excluye esté al día. Si no se puede leer desde aquí (falta
  // elegir la encuesta), se crea igual y queda el aviso de siempre.
  const alDia = useQuienRespondioAlDia(estado, () => undefined);
  const releer = Boolean(envio.excluye) && paraActualizar(estado).puede;

  const crear = async () => {
    setCreando(true); setError("");
    try {
      if (releer && !(await alDia.actualizar())) return;
      const r = await apiCrearBorrador({
        campaign_id: estado.campaign_id,
        send_id: envio.send_id,
        list_id: estado.audiencia.list_id,
        from_name: estado.remitente.from_name,
        reply_to: estado.remitente.reply_to,
      });
      setRecuperado(r.recuperado);
      onCambio();
    } catch (e) {
      setError(textoDeError(e, "No se pudo crear el borrador."));
    } finally {
      setCreando(false);
    }
  };

  const detalle = detalleDelBorrador(envio);

  return (
    <li className="rec-ruta-envio">
      <div className="rec-ruta-envio-cabeza">
        <span className="rec-ruta-envio-nombre">{envio.label}</span>
        {envio.date ? <span className="rec-ruta-envio-fecha">{fechaCorta(envio.date)}</span> : null}
        <span className={`rec-ruta-chip is-${!b ? "falta" : st === "sent" ? "hecho" : st === "borrado" ? "aviso" : "espera"}`}>
          {rotuloDelBorrador(envio)}
        </span>
      </div>
      <p className="rec-ruta-nota">{destinatarios.texto}</p>
      {detalle ? <p className="rec-ruta-nota">{detalle}</p> : null}
      {revisionPendiente ? <p className="rec-ruta-nota">Este envío tiene puntos por corregir en la Revisión del editor.</p> : null}
      {destinatarios.aviso ? <Alert kind="warn">{destinatarios.aviso}</Alert> : null}
      {borradorConOtraEtiqueta(envio) ? (
        <Alert kind="warn">Este borrador se dirige a una etiqueta anterior y no a la lista cargada ahora. Crea otro y borra el anterior en Mailchimp.</Alert>
      ) : null}
      <div className="rec-ruta-acciones">
        {!enCamino || borradorConOtraEtiqueta(envio) ? (
          <PulsoButton
            variant={vivo ? "secondary" : "primary"}
            size="sm"
            disabled={Boolean(bloqueado) || creando}
            title={bloqueado || undefined}
            onClick={() => void crear()}
          >
            <FilePen size={14} aria-hidden /> {alDia.actualizando ? "Leyendo quién respondió" : creando ? "Creando" : vivo ? "Crear otro borrador" : "Crear el borrador"}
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
      {vivo && !enCamino && b?.mailchimp?.revision ? <RevisionDeMailchimpDelBorrador revision={b.mailchimp.revision} /> : null}
      {releer && !enCamino ? <p className="rec-ruta-nota">Al crearlo, primero se vuelve a leer quién respondió.</p> : null}
      {alDia.aviso ? <p className="rec-ruta-nota is-aviso" role="status">{alDia.aviso}</p> : null}
      {recuperado ? (
        <p className="rec-ruta-nota" role="status">Mailchimp ya había creado este borrador en un intento anterior sin respuesta. Se usa ese y no hay otro.</p>
      ) : null}
      {error || alDia.error ? <p className="rec-ruta-error" role="alert">{error || alDia.error}</p> : null}
    </li>
  );
}

// M1 "Listo para salir": lo que Mailchimp revisa del borrador antes de dejarlo enviar, con sus palabras (vienen de
// Mailchimp, en su idioma). Se lee al abrir este paso.
function RevisionDeMailchimpDelBorrador({ revision }: { revision: RevisionDeMailchimp }) {
  if (revision.listo && !revision.observaciones.length) {
    return <p className="rec-ruta-nota is-listo">Mailchimp revisó el borrador: está listo para enviar.</p>;
  }
  return (
    <div className="rec-ruta-revision-mc">
      <p className="rec-ruta-nota">
        {revision.listo ? "Mailchimp lo deja enviar, con estas observaciones:" : "Mailchimp no lo deja enviar todavía:"}
      </p>
      <ul>
        {revision.observaciones.map((o, i) => (
          <li key={`${o.titulo}-${i}`} className={o.tipo === "error" ? "is-error" : "is-aviso"}>
            <b>{o.titulo}</b>{o.detalle ? `: ${o.detalle}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
