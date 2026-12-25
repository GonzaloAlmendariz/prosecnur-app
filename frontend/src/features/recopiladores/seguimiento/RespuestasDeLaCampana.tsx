// Material de campo > Correo > Seguimiento de la campaña abierta: quién respondió, solo en ella (ADR 0168).
//
// Las cifras son las de la campaña, no las del estudio. La lectura es la misma de Envíos y de Envío por Mailchimp
// (`useQuienRespondioAlDia`). La encuesta y el archivado se guardan con el seguimiento del estudio. El rendimiento de
// cada envío se ve en Monitoreo; la comparación entre campañas, en Seguimiento de correos.
//
// Contrato de Superficie: C1, cifras pares y tarjetas de alto propio; C3, sin Mailchimp la pestaña es un solo vacío;
// C4, el desplazamiento es del panel de la pestaña.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { apiGuardarConfigSeguimiento, type CambioDeConfig } from "../../../api/mailSeguimiento";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";
import { Alert } from "../../../components/Alert";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { CheckCheck, Loader2, Mail, RefreshCw, Users } from "../../../vendor/lucide-react";
import { A_MONITOREO_CORREO } from "../campanas/filasDelTraspaso";
import { useContactosStore } from "../correos/contactos/store";
import { MailchimpAvance } from "../correos/MailchimpAvance";
import { resumenDeSincronizacion } from "../correos/sincronizacionModel";
import { paraActualizar, useQuienRespondioAlDia } from "../correos/useQuienRespondioAlDia";
import { EncuestaDeLaCampana } from "./EncuestaDeLaCampana";
import { IrA, LLEGADA_AL_SELECTOR, hrefDeSeguimiento } from "./enlacesDeSeguimiento";
import { MomentoDelEnvio } from "./MomentoDelEnvio";
import { cifrasDeLaCampana, siguienteEnvio } from "./modeloRespuestas";
import { necesitaSurveyMonkey } from "./modeloSeguimiento";
import { AvisoDeConexiones, Resultado, useConexiones } from "./piezas";
import { useSeguimientoStore } from "./store";
import { useOperacion } from "./useOperacion";
import "../../../app/tokens-datos.css";
import "../correos/correosSincronizacion.css";
import "./seguimiento.css";
import "./respuestasDeLaCampana.css";
import { mensajeDeError } from "../../../components/errorPresentation";

type Props = {
  /** `campaign_id` de la campaña (sin el prefijo `correo.`). */
  campaignId: string;
  hrefs: { envios: string; contactos: string };
  onListo?: (listo: boolean) => void;
};

export function RespuestasDeLaCampana({ campaignId, hrefs, onListo }: Props) {
  const navigate = useNavigate();
  const estado = useSeguimientoStore((s) => s.estado);
  const carga = useSeguimientoStore((s) => s.carga);
  const errorDelEstado = useSeguimientoStore((s) => s.error);
  const conexiones = useConexiones();
  const guardado = useOperacion<void>();
  const [ruta, setRuta] = useState<EstadoDeLaRuta | null>(null);
  const [errorDeLaRuta, setErrorDeLaRuta] = useState("");
  const leerRuta = useCallback(async () => {
    try {
      setRuta(await apiEstadoDeLaRuta(campaignId));
      setErrorDeLaRuta("");
    } catch (e) {
      setErrorDeLaRuta(mensajeDeError(e, "No se pudo leer la campaña."));
    }
  }, [campaignId]);
  useEffect(() => { void leerRuta(); }, [leerRuta]);
  const releer = useCallback(() => {
    void leerRuta();
    void useSeguimientoStore.getState().cargar({ silencioso: true });
  }, [leerRuta]);
  const lectura = useQuienRespondioAlDia(ruta, releer);

  const campana = estado?.campanas.find((c) => c.campaign_id === campaignId) ?? null;
  const falla = errorDeLaRuta || (carga === "error" ? errorDelEstado || "No se pudo leer el seguimiento." : "");
  const listo = Boolean(falla) || (estado !== null && (campana === null || ruta !== null));
  useEffect(() => { onListo?.(listo); }, [listo, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  if (falla && (!estado || !ruta)) return <Alert kind="error">{falla}</Alert>;
  if (!estado) return <LoadingBlock label="Leyendo quién respondió" />;
  if (!campana) {
    return (
      <section className="rec-seg-tarjeta" aria-label="Quién respondió" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Mail size={18} />}
          titulo="La campaña no sale por Mailchimp"
          descripcion="La plataforma que envía el correo registra quién respondió."
        />
      </section>
    );
  }
  if (!campana.contactos) {
    return (
      <section className="rec-seg-tarjeta" aria-label="Quién respondió" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Users size={18} />}
          titulo="La campaña no tiene contactos"
          accion={<IrA href={hrefs.contactos} llegada={LLEGADA_AL_SELECTOR}>Importar la lista</IrA>}
        />
      </section>
    );
  }
  if (!ruta) return <LoadingBlock label="Leyendo quién respondió" />;

  const guardar = (cambio: CambioDeConfig) => guardado.correr(async () => {
    useSeguimientoStore.getState().aplicar(await apiGuardarConfigSeguimiento(cambio));
    await leerRuta();
  }, "No se pudo guardar.");
  const servicios: ("mailchimp" | "surveymonkey")[] = necesitaSurveyMonkey([campana]) ? ["mailchimp", "surveymonkey"] : ["mailchimp"];
  const conectado = servicios.every((s) => conexiones[s]);
  const paso = paraActualizar(ruta);
  // La falta de conexión ya la dice el aviso de arriba, con su botón.
  const motivo = !conectado || paso.puede ? "" : paso.motivo;
  const siguiente = siguienteEnvio(ruta);
  const resumen = lectura.resultado ? resumenDeSincronizacion(lectura.resultado) : null;
  const abrirPendientes = () => {
    const contactos = useContactosStore.getState();
    contactos.abrirCampana(campaignId);
    contactos.setRespondio("no");
    navigate(hrefs.contactos);
  };

  return (
    <div className="rec-resp">
      <CifrasEnTarjeta cifras={cifrasDeLaCampana(campana, siguiente)} grupo="material-campo/correo/seguimiento/campana/cifras" />
      <AvisoDeConexiones necesita={servicios} />
      <MomentoDelEnvio campaignId={campaignId} hrefEnvios={hrefs.envios} />
      <section className="rec-seg-tarjeta" aria-labelledby="rec-resp-lectura">
        <header className="rec-seg-cabeza">
          <h3 id="rec-resp-lectura" className="rec-seg-titulo"><CheckCheck size={16} aria-hidden /> Lectura de respuestas</h3>
          <span className="rec-seg-acciones">
            {campana.respondieron != null ? (
              <PulsoButton variant="secondary" size="sm" onClick={abrirPendientes}><Users size={14} aria-hidden /> Contactos sin respuesta</PulsoButton>
            ) : null}
            <PulsoButton
              variant="primary"
              size="sm"
              disabled={!conectado || !paso.puede || lectura.actualizando}
              title={conectado ? motivo || undefined : "Falta una conexión"}
              onClick={() => void lectura.actualizar({ archivar: estado.config.archivar })}
            >
              {lectura.actualizando ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
              Actualizar quién respondió
            </PulsoButton>
          </span>
        </header>
        {motivo ? <p className="rec-seg-nota">{motivo}</p> : null}
        <div className="rec-resp-ajustes">
          <PulsoField label={campana.plataforma === "kobo" ? "Formulario de Kobo" : "Encuesta de SurveyMonkey"}>
            <EncuestaDeLaCampana campana={campana} rotulo="Encuesta de la campaña" ocupado={guardado.corriendo || lectura.actualizando} onEncuesta={(id) => { void guardar({ encuestas: { [campaignId]: id } }); }} />
          </PulsoField>
          <PulsoSwitch
            label="Archivar en Mailchimp a quienes respondieron"
            description="Rige para todas las campañas del estudio. Lo archivado no se cobra y se puede restaurar."
            checked={estado.config.archivar}
            disabled={guardado.corriendo || lectura.actualizando}
            onCheckedChange={(archivar) => { void guardar({ archivar }); }}
          />
        </div>
        {guardado.error ? <p className="rec-seg-error" role="alert">{guardado.error}</p> : null}
        {lectura.actualizando ? <MailchimpAvance avance={lectura.avance} rotulo="Leyendo respuestas" /> : null}
        {lectura.error ? <p className="rec-seg-error" role="alert">{lectura.error}</p> : null}
        {resumen ? <Resultado titulo={resumen.titulo} lineas={resumen.lineas.map((texto) => ({ texto }))} /> : null}
      </section>
      <nav className="rec-resp-enlaces" aria-label="Más sobre los envíos">
        <AbrirEnModulo modulo="monitoreo" ruta={A_MONITOREO_CORREO} vista="el rendimiento de cada envío" />
        <IrA href={hrefDeSeguimiento("respondieron")}>{estado.campanas.length > 1 ? `Las ${formatoConteo(estado.campanas.length)} campañas del estudio` : "Seguimiento de correos"}</IrA>
      </nav>
    </div>
  );
}
