// Correo > Entrega > Audiencia: la lista de Mailchimp a la que salen los correos del estudio.
//
// Decisión de Gonzalo (2026-12-08): la audiencia se elige aquí, en Entrega, donde se exporta, y no en
// Seguimiento. Es una sola para todo el estudio (`config.list_id` del seguimiento): cambiarla aquí la cambia
// para todas las campañas de correo, y así se dice.
//
// Contrato de Superficie:
// - C1: `material-campo/correo/entrega/audiencia` (intrinsic): la elección y, debajo, cómo entra esta campaña.
// - C3: sin conexión, el aviso con "Abrir Conexiones" vive dentro de la tarjeta; una campaña que no sale por
//   Mailchimp lo dice con su causa, sin pintar una audiencia que no usa.
// - C5: las cifras salen del estado del seguimiento (`personas`, `con_enlace`), con su base.

import { useEffect } from "react";

import { apiGuardarConfigSeguimiento } from "../../../api/mailSeguimiento";
import type { MailPlatform } from "../../../api/materialMail";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Archive, Users } from "../../../vendor/lucide-react";
import { AvisoDeConexiones } from "../seguimiento/piezas";
import { useSeguimientoStore } from "../seguimiento/store";
import { useOperacion } from "../seguimiento/useOperacion";
import { NOMBRE_DE_PLATAFORMA } from "./dialectos";
import { guardarAudienciaEnCampanas } from "./mailchimpPorApiModel";
import "../seguimiento/seguimiento.css";

type Props = {
  /** Id del correo (`campaign_id` del seguimiento). */
  campaignId: string;
  plataforma: MailPlatform | null;
  onListo?: (listo: boolean) => void;
};

export function AudienciaDeMailchimp({ campaignId, plataforma, onListo }: Props) {
  const estado = useSeguimientoStore((s) => s.estado);
  const carga = useSeguimientoStore((s) => s.carga);
  const opciones = useSeguimientoStore((s) => s.opciones);
  const errorCarga = useSeguimientoStore((s) => s.error);
  const guardado = useOperacion<void>();

  useEffect(() => {
    const st = useSeguimientoStore.getState();
    void st.cargar({ silencioso: st.estado !== null });
    void st.cargarOpciones();
  }, []);

  const leido = carga === "lista" || carga === "error";
  useEffect(() => { onListo?.(leido); }, [leido, onListo]);

  if (plataforma && plataforma !== "mailchimp") {
    return (
      <section className="rec-seg-tarjeta" aria-label="Audiencia de Mailchimp" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Archive size={18} />}
          titulo="Esta campaña no usa una audiencia de Mailchimp"
          descripcion={`Sale por ${NOMBRE_DE_PLATAFORMA[plataforma]}: la lista de contactos se sube con el archivo de Exportar, en el editor.`}
        />
      </section>
    );
  }

  if (!estado) {
    if (carga !== "error") return <LoadingBlock label="Leyendo la audiencia del estudio" />;
    return (
      <section className="rec-seg-tarjeta" aria-label="Audiencia de Mailchimp" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Archive size={18} />}
          titulo="No se pudo leer la audiencia del estudio"
          descripcion={errorCarga || "No se pudo leer el seguimiento."}
          accion={<PulsoButton variant="secondary" size="sm" onClick={() => void useSeguimientoStore.getState().cargar()}>Reintentar</PulsoButton>}
        />
      </section>
    );
  }

  const audiencias = opciones?.mailchimp.audiences ?? [];
  const elegida = audiencias.find((a) => a.id === estado.config.list_id) ?? null;
  const esta = estado.campanas.find((c) => c.campaign_id === campaignId) ?? null;
  const otras = estado.campanas.filter((c) => c.campaign_id !== campaignId).length;

  return (
    <div className="rec-audiencia" data-qa-geometry-group="material-campo/correo/entrega/audiencia" data-qa-geometry-contract="intrinsic">
      <section className="rec-seg-tarjeta" aria-labelledby="rec-audiencia-titulo">
        <header className="rec-seg-cabeza">
          <h3 id="rec-audiencia-titulo" className="rec-seg-titulo"><Archive size={16} aria-hidden /> Audiencia del estudio</h3>
        </header>
        <p className="rec-audiencia-texto">
          Es la lista de Mailchimp de todas las campañas de correo del estudio: la misma para cada una.
          {otras > 0 ? ` Cambiarla aquí la cambia también para ${otras === 1 ? "la otra campaña" : `las otras ${otras} campañas`}.` : ""}
        </p>
        <AvisoDeConexiones necesita={["mailchimp"]} />
        <div className="rec-seg-fila">
          <PulsoField label="Audiencia de Mailchimp">
            <PulsoSelect
              value={estado.config.list_id || undefined}
              placeholder="Elige la audiencia"
              disabled={guardado.corriendo || !audiencias.length}
              options={audiencias.map((a) => ({
                value: a.id,
                label: `${a.name}${a.member_count != null ? ` (${formatoConteo(a.member_count)} contactos)` : ""}`,
              }))}
              onValueChange={(list_id) => {
                // La audiencia es del estudio, pero el editor (Envíos > Mailchimp) y la Lista de prueba leen la
                // elección recordada de cada campaña, y con ella se crea el borrador. Se reescribe en todas las
                // campañas de correo del estudio para que ninguna salga a la audiencia anterior.
                guardarAudienciaEnCampanas([campaignId, ...estado.campanas.map((c) => c.campaign_id)], list_id);
                void guardado.correr(async () => {
                  useSeguimientoStore.getState().aplicar(await apiGuardarConfigSeguimiento({ list_id }));
                }, "No se pudo guardar la audiencia.");
              }}
            />
          </PulsoField>
        </div>
        {guardado.error ? <p className="rec-seg-error" role="alert">{guardado.error}</p> : null}
        {estado.config.list_id && !elegida ? (
          <p className="rec-audiencia-texto">Hay una audiencia guardada: su nombre se lee de Mailchimp al conectarlo.</p>
        ) : null}
      </section>

      <section className="rec-seg-tarjeta" aria-labelledby="rec-audiencia-campana">
        <header className="rec-seg-cabeza">
          <h3 id="rec-audiencia-campana" className="rec-seg-titulo"><Users size={16} aria-hidden /> Esta campaña en la audiencia</h3>
        </header>
        {esta && esta.contactos ? (
          <CifrasEnTarjeta
            grupo="material-campo/correo/entrega/audiencia/campana"
            cifras={[
              {
                id: "personas",
                rotulo: "Personas en la lista",
                valor: formatoConteo(esta.personas),
                nota: esta.publico ? `Público: ${esta.publico}` : "Sin público",
              },
              {
                id: "enlace",
                rotulo: "Con enlace personal",
                valor: formatoConteo(esta.con_enlace),
                de: esta.personas,
                tono: esta.personas > 0 && esta.con_enlace >= esta.personas ? "listo" : undefined,
              },
            ]}
          />
        ) : (
          <EstadoVacio
            icono={<Users size={18} />}
            titulo="Esta campaña todavía no tiene contactos"
            descripcion="La lista se importa en Origen > Contactos."
          />
        )}
      </section>
    </div>
  );
}
