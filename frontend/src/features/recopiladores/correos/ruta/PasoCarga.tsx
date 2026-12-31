// Paso 7 de Envío por Mailchimp: subir los contactos a la audiencia, cada uno con sus campos (nombre, enlace,
// saludo y los que use el correo) y sus etiquetas (público y grupo de control). Corre como trabajo con avance. Lo
// subido queda registrado en el proyecto: si la lista o los enlaces cambian después, el paso lo dice.

import { useState } from "react";

import {
  apiCargarAudiencia,
  normalizeResultadoDeAudiencia,
  type ResultadoDeAudiencia,
} from "../../../../api/mailchimpSync";
import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Upload } from "../../../../vendor/lucide-react";
import { CambiosDeLaCarga } from "./CambiosDeLaCarga";
import { CamposDeLaAudiencia } from "../CamposDeLaAudiencia";
import { MailchimpAvance } from "../MailchimpAvance";
import { PANEL_CORREO_DESTINATARIOS } from "../panelesCorreos";
import { resumenDeAudiencia } from "../mailchimpPorApiModel";
import { esperarTrabajo, type AvanceDeTrabajo } from "../mailchimpTrabajo";
import { audienciaLista, bloqueosDeLaCarga, conectado, enlacesListos } from "./modeloRuta";
import type { IrA } from "./tipos";
import { textoDeError } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; irA: IrA; onCambio: () => void };

export function PasoCarga({ estado, irA, onCambio }: Props) {
  const [avance, setAvance] = useState<AvanceDeTrabajo | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<ResultadoDeAudiencia | null>(null);
  const corriendo = avance !== undefined;
  const bloqueos = bloqueosDeLaCarga(estado);
  const falta = !conectado(estado) ? "Conecta Mailchimp (paso 1)."
    : !audienciaLista(estado) ? "Elige o crea la audiencia (paso 2)."
      : estado.contactos.efectivos === 0 ? "Importa la lista de contactos (paso 4)."
        : !enlacesListos(estado) ? "Genera el enlace de cada persona (paso 5)."
          : bloqueos.length ? "Corrige lo que dice la revisión." : "";

  const subir = async () => {
    setAvance(null); setError(""); setResultado(null);
    try {
      const { job_id } = await apiCargarAudiencia({ campaign_id: estado.campaign_id, list_id: estado.audiencia.list_id, tag: estado.etiqueta_publico });
      setResultado(normalizeResultadoDeAudiencia(await esperarTrabajo(job_id, setAvance)));
      onCambio();
    } catch (e) {
      setError(textoDeError(e, "No se pudo subir la audiencia."));
    } finally {
      setAvance(undefined);
    }
  };

  const carga = estado.carga && estado.carga.list_id === estado.audiencia.list_id ? estado.carga : null;
  const resumen = resultado ? resumenDeAudiencia(resultado) : null;
  const n = estado.contactos.se_cargan;

  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Sube {formatoConteo(n)} {n === 1 ? "contacto" : "contactos"} a "{estado.audiencia.nombre ?? "la audiencia"}" con la
        etiqueta "{estado.etiqueta_publico}"
        {estado.reglas.control_activo ? ` y marca a las ${formatoConteo(estado.reglas.control_personas)} del grupo de control con "${estado.reglas.control_etiqueta}"` : ""}.
        Quien ya estaba en la audiencia se actualiza, y quien salió de la lista pierde la etiqueta y deja de recibir los correos.
      </p>
      {carga && !resultado ? (
        <p className={`rec-ruta-texto${estado.carga_desfasada ? "" : " is-listo"}`}>
          Última carga: {fechaConHora(carga.at)}, {formatoConteo(carga.recipients)} contactos
          ({formatoConteo(carga.created)} nuevos, {formatoConteo(carga.updated)} actualizados
          {carga.failed ? `, ${formatoConteo(carga.failed)} rechazados` : ""}).
        </p>
      ) : null}
      {falta ? null : <CambiosDeLaCarga estado={estado} ocupado={corriendo} onCambio={onCambio} />}
      {bloqueos.length ? (
        <Alert kind="error" acciones={bloqueos.some((b) => b.code === "tags_have_columns")
          ? <PulsoButton variant="secondary" size="sm" onClick={() => irA("preparacion", "editor", PANEL_CORREO_DESTINATARIOS.id)}>Abrir Personas</PulsoButton>
          : <PulsoButton variant="secondary" size="sm" onClick={() => irA("preparacion", "contactos")}>Abrir Contactos</PulsoButton>}>
          {bloqueos.map((b) => b.detalle).join(" ")}
        </Alert>
      ) : null}
      <div className="rec-ruta-acciones">
        <PulsoButton variant="primary" size="sm" disabled={Boolean(falta) || corriendo} title={falta || undefined} onClick={() => void subir()}>
          <Upload size={14} aria-hidden /> {carga ? "Subir cambios" : "Subir los contactos"}
        </PulsoButton>
        {falta && !corriendo ? <span className="rec-ruta-nota">{falta}</span> : null}
      </div>
      {corriendo ? <MailchimpAvance avance={avance ?? null} rotulo="Subiendo contactos" /> : null}
      {error ? <p className="rec-ruta-error" role="alert">{error}</p> : null}
      {resumen ? (
        <div className="rec-ruta-resultado" role="status">
          <b>{resumen.titulo}</b>
          {resumen.lineas.map((l) => <span key={l}>{l}</span>)}
        </div>
      ) : null}
      <CamposDeLaAudiencia key={estado.contactos.se_cargan} campaignId={estado.campaign_id} />
    </div>
  );
}
