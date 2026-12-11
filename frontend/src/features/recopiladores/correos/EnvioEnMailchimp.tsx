// Tarjeta "Mailchimp" del panel Envíos del editor, en una campaña de Mailchimp: dónde está ESTE envío en Mailchimp
// (sin borrador, borrador, programado, enviado) y el botón que lleva a Entrega › Envío por Mailchimp, donde se suben
// los contactos y se crea el borrador. Antes este panel repetía la carga y el borrador con una audiencia y un remitente
// guardados en el navegador, distintos de los del estudio; ahora hay un solo recorrido y una sola audiencia.
//
// Contrato de Superficie: C1 `material-campo/correo/envios/mailchimp` (intrinsic), dentro del detalle del envío y sin
// scroll propio; C3, la lectura que falla o el envío sin guardar se dicen dentro de la tarjeta.

import type { MailSend } from "../../../api/materialMail";
import { PulsoButtonEnlace } from "../../../components/PulsoButton";
import { ExternalLink } from "../../../vendor/lucide-react";
import { IrA, hrefDeAudiencia } from "../seguimiento/enlacesDeSeguimiento";
import { detalleDelBorrador, rotuloDelBorrador } from "./ruta/modeloRuta";
import { useEstadoDeLaRuta } from "./useEstadoDeLaRuta";
import "./correosSincronizacion.css";
import "./ruta/ruta.css";

type Props = {
  campaignId: string;
  envio: Pick<MailSend, "send_id" | "label">;
};

export function EnvioEnMailchimp({ campaignId, envio }: Props) {
  const { estado, error } = useEstadoDeLaRuta(campaignId);
  const delEnvio = estado?.envios.find((s) => s.send_id === envio.send_id) ?? null;
  const b = delEnvio?.borrador ?? null;
  const st = b?.mailchimp?.estado ?? null;
  const tono = !b ? "falta" : st === "sent" ? "hecho" : st === "borrado" ? "aviso" : "espera";

  return (
    <section
      className="rec-sync rec-mc"
      aria-label={`${envio.label || "Envío"} en Mailchimp`}
      data-qa-geometry-group="material-campo/correo/envios/mailchimp"
      data-qa-geometry-contract="intrinsic"
    >
      <header className="rec-sync-cabeza">
        <h5 className="rec-sync-titulo">Mailchimp</h5>
        {delEnvio ? <span className={`rec-ruta-chip is-${tono}`}>{rotuloDelBorrador(delEnvio)}</span> : null}
      </header>
      {!estado && !error ? <p className="rec-sync-intro" role="status">Leyendo el envío en Mailchimp</p> : null}
      {error ? <p className="rec-mail-problema-linea" role="alert">{error}</p> : null}
      {estado && !delEnvio ? (
        <p className="rec-sync-intro">Este envío todavía no está guardado: aparece en Salida a campo cuando se guarda el correo.</p>
      ) : null}
      {delEnvio && b ? <p className="rec-sync-intro">{detalleDelBorrador(delEnvio)}</p> : null}
      <p className="rec-sync-intro">
        Los contactos se suben y el borrador de cada envío se crea en Salida a campo, Envío por Mailchimp, con la audiencia y el
        remitente del estudio. El envío se pulsa en Mailchimp.
      </p>
      <span className="rec-mc-acciones">
        <IrA href={hrefDeAudiencia(campaignId)} llegada={{ pasoDeLaRuta: "envios" }}>Abrir en Salida a campo</IrA>
        {b?.edit_url && st !== "borrado" ? (
          <PulsoButtonEnlace variant="ghost" size="sm" href={b.edit_url} target="_blank" rel="noreferrer">
            Abrir en Mailchimp <ExternalLink size={14} aria-hidden />
          </PulsoButtonEnlace>
        ) : null}
      </span>
    </section>
  );
}
