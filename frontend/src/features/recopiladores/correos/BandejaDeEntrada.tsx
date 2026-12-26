// "En la bandeja de entrada": cómo se ve el correo ANTES de abrirlo, en la lista de una bandeja de computadora y en
// la de un celular: remitente, asunto y texto de vista previa, cortados por el ancho como los corta el cliente de
// correo. Se usa en Revisión (Lista de prueba y Aprobación), con el correo GUARDADO y el envío elegido.
//
// El remitente es el del estudio (Entrega › Envío por Mailchimp, paso Remitente); sin él, la fila lo dice. Quien ya
// leyó el estado de la ruta lo pasa; si no, la tarjeta lo lee.
//
// Contrato de Superficie: la tarjeta contiene su vacío y su error (C3); las dos bandejas tienen alto propio (C2).

import { useEffect, useState } from "react";

import { apiMailPreview } from "../../../api/materialMail";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Panel } from "../../../components/Panel";
import { Inbox } from "../../../vendor/lucide-react";
import { IrA, hrefDeAudiencia } from "../seguimiento/enlacesDeSeguimiento";
import { useEstadoDeLaRuta } from "./useEstadoDeLaRuta";
import "./bandejaDeEntrada.css";

type Lectura = { fase: "leyendo" } | { fase: "lista"; asunto: string; preheader: string } | { fase: "error"; causa: string };

type Props = {
  campaignId: string;
  /** El envío a mostrar; sin él, la invitación. */
  sendId?: string | null;
  /** El nombre del remitente del estudio, si quien la monta ya lo leyó; `undefined` la hace leerlo. */
  remitente?: string | null;
  /** Quien la monta todavía lee el remitente: no se dice que falta. */
  leyendo?: boolean;
  /** Con `false` no pone el botón al paso Remitente (quien la monta ya lo ofrece). */
  conEnlace?: boolean;
};

export function BandejaDeEntrada({ campaignId, sendId = null, remitente: dado, leyendo = false, conEnlace = true }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const ruta = useEstadoDeLaRuta(campaignId, dado === undefined);
  const remitente = ((dado === undefined ? ruta.estado?.remitente.from_name : dado) ?? "").trim();

  useEffect(() => {
    let vivo = true;
    setLectura({ fase: "leyendo" });
    apiMailPreview({ mode: "preview", campaign_id: campaignId, ejemplo: "femenino", envio: sendId ? { send_id: sendId } : null })
      .then((p) => { if (vivo) setLectura({ fase: "lista", asunto: p.subject, preheader: p.preheader }); })
      .catch((e: unknown) => { if (vivo) setLectura({ fase: "error", causa: mensajeDeError(e, "No se pudo leer el correo.") }); });
    return () => { vivo = false; };
  }, [campaignId, sendId]);

  const nombre = remitente || (leyendo ? "Leyendo" : "Falta el remitente");
  const inicial = (remitente || "?").slice(0, 1).toUpperCase();

  return (
    <Panel className="rec-bandeja" title={<><Inbox size={16} aria-hidden /> En la bandeja de entrada</>} data-qa-geometry-member>
      {lectura.fase === "leyendo" ? <p className="rec-bandeja-nota" role="status">Leyendo el asunto</p> : null}
      {lectura.fase === "error" ? <p className="rec-bandeja-nota is-error" role="alert">{lectura.causa}</p> : null}
      {lectura.fase === "lista" ? (
        <div className="rec-bandeja-cuerpo">
          <div className="rec-bandeja-pc" aria-label="Bandeja de una computadora">
            <span className="rec-bandeja-rotulo">Computadora</span>
            <div className="rec-bandeja-fila is-nueva">
              <span className={`rec-bandeja-de${remitente ? "" : " is-falta"}`}>{nombre}</span>
              <span className="rec-bandeja-linea"><b>{lectura.asunto || "Sin asunto"}</b> {lectura.preheader}</span>
              <span className="rec-bandeja-hora">10:00</span>
            </div>
          </div>
          <div className="rec-bandeja-movil" aria-label="Bandeja de un celular">
            <span className="rec-bandeja-rotulo">Celular</span>
            <div className="rec-bandeja-telefono">
              <div className="rec-bandeja-item">
                <span className="rec-bandeja-avatar" aria-hidden>{inicial}</span>
                <div className="rec-bandeja-item-cuerpo">
                  <div className="rec-bandeja-item-cabeza"><span className={`rec-bandeja-de${remitente ? "" : " is-falta"}`}>{nombre}</span><span className="rec-bandeja-hora">10:00</span></div>
                  <span className="rec-bandeja-asunto">{lectura.asunto || "Sin asunto"}</span>
                  <span className="rec-bandeja-pre">{lectura.preheader}</span>
                </div>
              </div>
            </div>
          </div>
          {!remitente ? (
            <div className="rec-bandeja-falta">
              <p className="rec-bandeja-nota">El nombre del remitente se escribe en Salida a campo, Envío por Mailchimp, paso Remitente.</p>
              {conEnlace ? <IrA href={hrefDeAudiencia(campaignId)} llegada={{ pasoDeLaRuta: "remitente" }}>Completar el remitente</IrA> : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}
