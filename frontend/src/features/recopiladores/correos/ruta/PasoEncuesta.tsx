// Paso 5 de Envío por Mailchimp: el enlace propio de cada persona a la encuesta, para saber quién respondió.
// Con Kobo, además: la cuenta conectada, el formulario con su pregunta oculta y que acepte respuestas sin iniciar
// sesión. Esto último la app lo arregla con un botón (antes había que ir a Kobo, Configuración › Compartir). La
// pregunta oculta se agrega en el formulario y se publica de nuevo: la app dice exactamente cuál.
// Los enlaces se generan en Origen › Contactos › Enlace personal.

import { useCallback, useEffect, useState } from "react";

import { apiMailContactosRevisarFormularioKobo, type RevisionDeFormularioKobo } from "../../../../api/mailContactos";
import { apiPermitirRespuestasSinSesion, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { CheckCircle2, Link2, Loader2, RotateCw, ShieldCheck } from "../../../../vendor/lucide-react";
import { ConectarKobo } from "./ConectarKobo";
import type { IrA } from "./tipos";
import { textoDeError, useAccion } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; irA: IrA; onCambio: () => void };

type Revision = { estado: "revisando" } | { estado: "lista"; r: RevisionDeFormularioKobo } | { estado: "error"; mensaje: string };

function useRevisionKobo(formulario: string, perfil: string, variable: string, activo: boolean) {
  const [revision, setRevision] = useState<Revision | null>(null);
  const revisar = useCallback(() => {
    if (!activo || !formulario) { setRevision(null); return () => undefined; }
    const control = new AbortController();
    setRevision({ estado: "revisando" });
    apiMailContactosRevisarFormularioKobo(formulario, perfil, variable || "t", control.signal)
      .then((r) => { if (!control.signal.aborted) setRevision({ estado: "lista", r }); })
      .catch((e: unknown) => { if (!control.signal.aborted) setRevision({ estado: "error", mensaje: textoDeError(e, "Kobo no respondió.") }); });
    return () => control.abort();
  }, [activo, formulario, perfil, variable]);
  useEffect(() => revisar(), [revisar]);
  return { revision, setRevision, revisar };
}

export function PasoEncuesta({ estado, irA, onCambio }: Props) {
  const e = estado.encuesta;
  const kobo = e.plataforma === "kobo";
  const koboConectado = estado.conexiones.kobo.conectado;
  const { revision, setRevision, revisar } = useRevisionKobo(e.formulario, e.perfil, e.variable, kobo && koboConectado);
  const permiso = useAccion();
  const c = estado.contactos;
  const variable = e.variable || "t";

  const permitir = () => void permiso.correr(async () => {
    const r = await apiPermitirRespuestasSinSesion({ formulario: e.formulario, perfil: e.perfil, variable });
    setRevision({ estado: "lista", r });
  }, "No se pudo cambiar el permiso en Kobo.");

  const irAEnlace = () => irA("preparacion", "contactos");
  const enlaces = c.efectivos > 0 ? `${formatoConteo(c.con_enlace)} de ${formatoConteo(c.efectivos)} contactos con enlace.` : "";

  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Cada persona recibe un enlace propio a la encuesta. Cuando responde, el enlace deja su marca en la respuesta y
        la app sabe a quién no mandarle el recordatorio.
      </p>

      {!e.plataforma || c.con_enlace === 0 ? (
        <p className="rec-ruta-texto">
          En Contactos, en Enlace personal, elige si la encuesta está en Kobo o en SurveyMonkey, elige el formulario y
          pulsa Generar enlaces.
        </p>
      ) : (
        <p className={`rec-ruta-texto${c.con_enlace >= c.efectivos ? " is-listo" : ""}`}>
          {c.con_enlace >= c.efectivos ? <CheckCircle2 size={14} aria-hidden /> : null}
          {kobo ? "Kobo" : "SurveyMonkey"}{e.nombre ? `, formulario "${e.nombre}"` : ""}. {enlaces}
        </p>
      )}

      {(kobo || !e.plataforma) && !koboConectado ? (
        <>
          <Alert kind={kobo ? "warn" : "info"}>
            {kobo ? "Falta conectar" : "Si la encuesta está en Kobo, conecta primero"} la cuenta de Kobo donde está el
            formulario. Sin ella no se elige el formulario ni se sabe quién respondió.
          </Alert>
          <ConectarKobo onConectado={() => { onCambio(); }} />
        </>
      ) : null}

      {kobo && koboConectado && e.formulario ? (
        <div className="rec-ruta-revision" aria-live="polite">
          <h4 className="rec-ruta-subtitulo">Revisión del formulario en Kobo</h4>
          {!revision || revision.estado === "revisando" ? (
            <p className="rec-ruta-estado"><Loader2 size={14} className="pulso-spin" aria-hidden /> Revisando el formulario en Kobo</p>
          ) : revision.estado === "error" ? (
            <Alert kind="error" acciones={<PulsoButton variant="secondary" size="sm" onClick={() => revisar()}>Reintentar</PulsoButton>}>
              {revision.mensaje}
            </Alert>
          ) : revision.r.listo ? (
            <p className="rec-ruta-texto is-listo"><CheckCircle2 size={14} aria-hidden /> {revision.r.mensaje}</p>
          ) : revision.r.causa === "anonimo" ? (
            <Alert kind="warn" acciones={(
              <PulsoButton variant="primary" size="sm" disabled={permiso.corriendo} onClick={permitir}>
                {permiso.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <ShieldCheck size={14} aria-hidden />}
                Permitir respuestas sin iniciar sesión
              </PulsoButton>
            )}>
              El formulario pide usuario y contraseña de Kobo, y quien abre el correo no los tiene. La app puede
              activarlo en Kobo por ti.
            </Alert>
          ) : (
            <Alert kind="warn" acciones={<PulsoButton variant="secondary" size="sm" onClick={() => revisar()}><RotateCw size={14} aria-hidden /> Revisar de nuevo</PulsoButton>}>
              {revision.r.mensaje}
              {revision.r.causa === "sin_campo" || revision.r.causa === "tipo_campo" || revision.r.causa === "en_grupo" ? (
                <span className="rec-ruta-xlsform">
                  En la hoja survey del XLSForm, una fila al inicio, fuera de los grupos: type <code>hidden</code>,
                  name <code>{variable}</code>, label vacío. Publica el formulario de nuevo en Kobo y vuelve a revisar.
                </span>
              ) : null}
            </Alert>
          )}
          {permiso.error ? <p className="rec-ruta-error" role="alert">{permiso.error}</p> : null}
        </div>
      ) : null}

      <div className="rec-ruta-acciones">
        <PulsoButton variant={c.con_enlace >= c.efectivos && c.efectivos > 0 ? "secondary" : "primary"} size="sm" disabled={c.efectivos === 0} onClick={irAEnlace}
          title={c.efectivos === 0 ? "Importa primero la lista de contactos." : undefined}>
          <Link2 size={14} aria-hidden /> {c.con_enlace > 0 ? "Enlace personal en Contactos" : "Generar los enlaces en Contactos"}
        </PulsoButton>
      </div>
    </div>
  );
}
