// «Quién ya respondió» en un recordatorio de Mailchimp (Envíos de la campaña).
// Mailchimp no sabe quién terminó la encuesta: este bloque lee las respuestas
// de SurveyMonkey o del formulario de Kobo (ADR 0150), las cruza con los tokens
// de los destinatarios y etiqueta en Mailchimp a quien respondió. El recordatorio va al segmento sin esa etiqueta.
// Corre como job (1.2): se muestra el avance que publica el backend.
//
// Dos usos: suelto (tarjeta propia, con su audiencia y la guía manual) o como
// paso de la tarjeta «Mailchimp» (`MailchimpPorApi`), que le pasa conexiones y
// audiencia y no necesita la guía porque crea el borrador.
//
// Contrato de Superficie: C1 `material-campo/correo/envios/respondieron`,
// intrinsic; vive dentro del detalle del envío y no tiene scroll propio.

import { useCallback, useEffect, useId, useState } from "react";

import {
  apiOpcionesDeSincronizacion,
  apiRevisarVariable,
  apiSincronizarRespuestas,
  normalizeResultado,
  type OpcionesDeSincronizacion,
  type ResultadoDeSincronizacion,
  type RevisionDeVariable,
} from "../../../api/mailchimpSync";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { useAbrirConfiguracion } from "../../home/useAbrirConfiguracion";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "../../../vendor/lucide-react";
import { MailchimpAvance } from "./MailchimpAvance";
import { mensajeDeError, remiteACuentas } from "./mailchimpPorApiModel";
import { esperarTrabajo, type AvanceDeTrabajo } from "./mailchimpTrabajo";
import { PASOS_EN_MAILCHIMP, guardarEleccion, leerEleccion, puedeActualizar, resumenDeSincronizacion, segmentoEnMailchimp } from "./sincronizacionModel";
import "./correosSincronizacion.css";

type Props = {
  campana: string | null;
  /** Como paso de la tarjeta «Mailchimp»: conexiones y audiencia vienen de afuera. */
  incrustado?: { opciones: OpcionesDeSincronizacion; audiencia: string; etiqueta: string; archivar: boolean; onArchivar: (archivar: boolean) => void };
  /** Avisa la etiqueta vigente (el borrador la excluye). */
  onEtiqueta?: (tag: string) => void;
  /** Avisa que la actualización terminó (Envío por Mailchimp vuelve a leer la campaña). */
  onActualizado?: () => void;
};

export function SincronizarRespuestas({ campana, incrustado, onEtiqueta, onActualizado }: Props) {
  const ids = useId();
  const abrirConfiguracion = useAbrirConfiguracion();
  const recordada = leerEleccion(campana);
  const [propias, setPropias] = useState<OpcionesDeSincronizacion | null>(null);
  const [cargando, setCargando] = useState(!incrustado);
  const [encuesta, setEncuesta] = useState(recordada?.survey_id ?? "");
  const [audienciaPropia, setAudiencia] = useState(recordada?.list_id ?? "");
  const [etiquetaPropia, setEtiqueta] = useState(recordada?.tag || "Respondió");
  // En Envío por Mailchimp la etiqueta es la de este estudio, público y ronda: la compone el motor y no se escribe.
  const etiqueta = incrustado?.etiqueta || etiquetaPropia;
  const [archivarPropio, setArchivarPropio] = useState(recordada?.archivar ?? false);
  // En Envío por Mailchimp es el ajuste del estudio, el mismo interruptor de Seguimiento.
  const archivar = incrustado?.archivar ?? archivarPropio;
  const [avance, setAvance] = useState<AvanceDeTrabajo | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<ResultadoDeSincronizacion | null>(null);
  // La encuesta elegida, ¿recibe la variable del token? Se pregunta al elegirla.
  const [revision, setRevision] = useState<{ encuesta: string; r: RevisionDeVariable } | null>(null);
  const trabajando = avance !== undefined;
  const opciones = incrustado?.opciones ?? propias;
  const audiencia = incrustado?.audiencia ?? audienciaPropia;

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const o = await apiOpcionesDeSincronizacion(campana);
      setPropias(o);
      if (o.mailchimp.audiences.length === 1) setAudiencia((a) => a || o.mailchimp.audiences[0].id);
    } catch (e) {
      setError(mensajeDeError(e, "No se pudieron leer las conexiones."));
    } finally {
      setCargando(false);
    }
  }, [campana]);
  const suelto = !incrustado;
  useEffect(() => { if (suelto) void cargar(); }, [cargar, suelto]);
  useEffect(() => { onEtiqueta?.(etiqueta.trim() || "Respondió"); }, [etiqueta, onEtiqueta]);

  const smConectado = !!(incrustado?.opciones ?? propias)?.surveymonkey.connected;
  // Con Kobo la encuesta es el formulario con que se generaron los enlaces.
  const deCampana = opciones?.campana && opciones.campana.campaign_id === campana ? opciones.campana : null;
  const kobo = deCampana?.plataforma === "kobo";
  const encuestaVigente = kobo ? deCampana?.formulario ?? "" : encuesta;
  useEffect(() => {
    if (!encuestaVigente || (!kobo && !smConectado)) return;
    let vigente = true;
    apiRevisarVariable({ campaign_id: campana, survey_id: kobo ? "" : encuestaVigente })
      .then((r) => { if (vigente) setRevision({ encuesta: encuestaVigente, r }); })
      // Sin veredicto no se afirma nada: la sincronización vuelve a revisar y dice la causa.
      .catch(() => { if (vigente) setRevision(null); });
    return () => { vigente = false; };
  }, [campana, encuestaVigente, kobo, smConectado]);
  const revisionVigente = revision && revision.encuesta === encuestaVigente ? revision.r : null;

  const sincronizar = async () => {
    setAvance(null); setError(""); setResultado(null);
    try {
      const { job_id } = await apiSincronizarRespuestas({
        campaign_id: campana, survey_id: encuestaVigente, list_id: audiencia, tag: etiqueta.trim() || "Respondió", archivar,
      });
      const r = normalizeResultado(await esperarTrabajo(job_id, setAvance));
      setResultado(r);
      onActualizado?.();
      guardarEleccion(campana, { survey_id: kobo ? encuesta : encuestaVigente, list_id: audiencia, tag: r.tag, ...(incrustado ? {} : { archivar }) });
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo actualizar."));
    } finally {
      setAvance(undefined);
    }
  };

  const mc = opciones?.mailchimp;
  const sm = opciones?.surveymonkey;
  const mcListo = !!mc?.connected && !mc.error;
  const listo = puedeActualizar({
    mailchimpListo: mcListo,
    surveymonkeyConectado: !!sm?.connected,
    encuesta: encuestaVigente,
    audiencia,
    coincide: revisionVigente ? revisionVigente.coincide : null,
    plataforma: kobo ? "kobo" : "surveymonkey",
  });
  const resumen = resultado ? resumenDeSincronizacion(resultado) : null;
  const Titulo = incrustado ? "h6" : "h5";

  return (
    <section
      className={`rec-sync${incrustado ? " rec-sync--paso" : ""}`}
      aria-labelledby={`${ids}-titulo`}
      data-qa-geometry-group="material-campo/correo/envios/respondieron"
      data-qa-geometry-contract="intrinsic"
    >
      <header className="rec-sync-cabeza">
        <Titulo id={`${ids}-titulo`} className="rec-sync-titulo">Quién ya respondió</Titulo>
        {!incrustado && !cargando && mcListo ? (
          <span className="rec-sync-chip" title={`Clave ${mc?.masked ?? ""}`}><CheckCircle2 size={12} aria-hidden /> Mailchimp conectado</span>
        ) : null}
      </header>
      <p className="rec-sync-intro">
        Trae de {kobo ? "Kobo" : "SurveyMonkey"} quién terminó la encuesta{incrustado ? "." : ` y le pone la etiqueta "${etiqueta || "Respondió"}" en Mailchimp.`}
      </p>

      {cargando ? (
        <p className="rec-sync-estado"><Loader2 size={14} className="pulso-spin" aria-hidden /> Revisando las conexiones</p>
      ) : null}

      {!cargando && !kobo && sm && !sm.connected ? (
        <p className="rec-mail-problema-linea" role="status">
          Falta la conexión con SurveyMonkey: sin ella no se sabe quién respondió.{" "}
          <PulsoButton variant="link" size="sm" onClick={() => abrirConfiguracion("connections")}>Conectar SurveyMonkey</PulsoButton>
        </p>
      ) : null}

      {!incrustado && !cargando && mc && !mcListo ? (
        <p className="rec-mail-problema-linea" role="status">
          {mc.error ? 'No se pudo leer Mailchimp con la clave guardada: revísala con "Verificar" en Ajustes, Cuentas conectadas.' : "Falta conectar Mailchimp."}{" "}
          <PulsoButton variant="link" size="sm" onClick={() => abrirConfiguracion("connections")}>{mc.error ? "Abrir Cuentas conectadas" : "Conectar Mailchimp"}</PulsoButton>
        </p>
      ) : null}

      {!cargando && mcListo ? (
        <>
          {kobo ? (
            <p className="rec-env-campo rec-sync-formulario">
              <span className="rec-mail-campo-rotulo"><span>Formulario de Kobo</span></span>
              <span>{deCampana?.formulario_nombre || deCampana?.formulario || "Sin formulario: elígelo en Contactos › Enlace personal."}</span>
            </p>
          ) : (
            <label className="rec-env-campo">
              <span className="rec-mail-campo-rotulo"><span>Encuesta de SurveyMonkey</span></span>
              <select className="rec-mail-select" value={encuesta} disabled={trabajando} onChange={(e) => setEncuesta(e.target.value)}>
                <option value="">Elige la encuesta</option>
                {(sm?.surveys ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}{s.response_count != null ? ` (${s.response_count.toLocaleString("es-PE")} respuestas)` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!incrustado ? (
            <label className="rec-env-campo">
              <span className="rec-mail-campo-rotulo"><span>Audiencia de Mailchimp</span></span>
              <select className="rec-mail-select" value={audiencia} disabled={trabajando} onChange={(e) => setAudiencia(e.target.value)}>
                <option value="">Elige la audiencia</option>
                {(mc?.audiences ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}{a.member_count != null ? ` (${a.member_count.toLocaleString("es-PE")} contactos)` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {revisionVigente ? (
            <p
              className={`rec-sync-variable${revisionVigente.coincide ? "" : " rec-sync-variable--falta"}`}
              role="status"
              data-testid="sync-variable"
            >
              {revisionVigente.coincide ? <CheckCircle2 size={14} aria-hidden /> : <AlertTriangle size={14} aria-hidden />}
              <span>{revisionVigente.mensaje}</span>
            </p>
          ) : null}
          {!incrustado ? (
            <label className="rec-env-campo">
              <span className="rec-mail-campo-rotulo"><span>Etiqueta</span></span>
              <input className="rec-mail-input" value={etiqueta} maxLength={60} disabled={trabajando} onChange={(e) => setEtiqueta(e.target.value)} />
            </label>
          ) : null}
          <PulsoSwitch
            size="sm"
            label="Archivar en Mailchimp a quienes respondieron"
            description={`${incrustado ? "Rige para todas las campañas del estudio. " : ""}Lo archivado no se cobra y se puede restaurar.`}
            checked={archivar}
            disabled={trabajando}
            onCheckedChange={incrustado?.onArchivar ?? setArchivarPropio}
          />
          <span className="rec-sync-accion">
            <PulsoButton variant="primary" size="sm" className="rec-sync-boton" disabled={!listo || trabajando} onClick={() => void sincronizar()}>
              {trabajando ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
              Actualizar quién respondió
            </PulsoButton>
          </span>
        </>
      ) : null}

      {trabajando ? <MailchimpAvance avance={avance ?? null} rotulo="Cruzando respuestas" /> : null}

      {error ? (
        <p className="rec-mail-problema-linea" role="alert">
          {error}
          {remiteACuentas(error) ? <>{" "}<PulsoButton variant="link" size="sm" onClick={() => abrirConfiguracion("connections")}>Abrir Cuentas conectadas</PulsoButton></> : null}
        </p>
      ) : null}

      {resumen && resultado ? (
        <div className="rec-sync-resultado" role="status">
          <b>{resumen.titulo}</b>
          {resumen.lineas.map((l) => <span key={l}>{l}</span>)}
        </div>
      ) : null}

      {!incrustado ? (
        <div className="rec-sync-guia">
          <span className="rec-sync-guia-titulo">Para enviar el recordatorio</span>
          <ol className="rec-sync-pasos" aria-label="Cómo sale el recordatorio en Mailchimp">
            {PASOS_EN_MAILCHIMP.map((p, i) => (
              <li key={p}>
                <span className="rec-sync-num" aria-hidden>{i + 1}</span>
                <span>
                  {i === 3 ? <>En To, elige el segmento <code className="rec-sync-segmento">{segmentoEnMailchimp(etiqueta.trim() || "Respondió")}</code> y envía con Send.</> : p}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
