// Material de campo › Plan del estudio › Cambiar fecha: la fecha prevista de un envío que pasó sin salir. Guarda en
// los envíos de su campaña, los mismos de Preparación. La app no envía: cambia el plan, no lo programado en Mailchimp.

import { useEffect, useState } from "react";

import { apiMailTemplate, apiMailTemplatePut } from "../../../api/materialMail";
import { mensajeDeError } from "../../../components/errorPresentation";
import { CampoFecha } from "../../../components/CampoFecha";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaDia } from "../../../lib/formatoFecha";
import { CalendarRange } from "../../../vendor/lucide-react";

export type EnvioConFecha = { campanaId: string; sendId: string; nombre: string; publico: string; fecha: string };

export async function guardarFechaDeEnvio(envio: Pick<EnvioConFecha, "campanaId" | "sendId">, fecha: string) {
  const campana = envio.campanaId.replace(/^correo\./, "");
  const actual = await apiMailTemplate(campana);
  if (!actual.sends.some((s) => s.send_id === envio.sendId)) throw new Error("El envío ya no está en su campaña.");
  await apiMailTemplatePut({
    template: actual.template,
    expected_revision: actual.state_revision,
    campaign_id: campana,
    sends: actual.sends.map((s) => (s.send_id === envio.sendId ? { ...s, date: fecha } : s)),
  });
}

type Props = { envio: EnvioConFecha | null; hoy: string; onCerrar: () => void; onGuardada: () => void };

export function CambiarFechaDeEnvio({ envio, hoy, onCerrar, onGuardada }: Props) {
  const [fecha, setFecha] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setFecha(""); setError(""); }, [envio]);

  const guardar = () => {
    if (!envio || !fecha) return;
    setGuardando(true);
    setError("");
    guardarFechaDeEnvio(envio, fecha)
      .then(onGuardada)
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo guardar la fecha.")))
      .finally(() => setGuardando(false));
  };

  return (
    <Dialog
      size="sm"
      open={envio !== null}
      onOpenChange={(v) => { if (!v) onCerrar(); }}
      icon={<CalendarRange size={16} aria-hidden />}
      title="Cambiar fecha"
      subtitle={envio ? `${envio.nombre}, ${envio.publico}` : ""}
      footer={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" onClick={guardar} disabled={!fecha || guardando}>Guardar fecha</PulsoButton>
        </>
      )}
    >
      <div className="rec-plan-fecha">
        <dl>
          <dt>Fecha prevista</dt><dd>{envio ? fechaDia(envio.fecha) : ""}</dd>
          <dt>Fecha nueva</dt><dd><CampoFecha aria-label="Fecha nueva" value={fecha} min={hoy || undefined} onChange={setFecha} /></dd>
        </dl>
        <p className="rec-plan-nota">Cambia solo el plan del estudio. Un envío ya programado se reprograma en Mailchimp.</p>
        {error ? <p className="rec-plan-nota is-error" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
