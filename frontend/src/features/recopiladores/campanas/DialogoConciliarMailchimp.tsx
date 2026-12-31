// Conciliar a mano las campañas de Mailchimp de un público con su plan (modeloConciliacion.ts).
//
// Una fila por campaña de Mailchimp, en orden de envío, con un selector: un envío del plan, un grupo de él o fuera
// del plan. Guarda por el id de la campaña; el plan del estudio vuelve recalculado.

import { useEffect, useState } from "react";

import { apiConciliarConMailchimp, type PlanDelEstudio, type PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { fechaConHora } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Link2 } from "../../../vendor/lucide-react";
import { aConciliacion, opcionesDelPublico, valorDe } from "./modeloConciliacion";

const POR: Record<string, string> = {
  registro: "",
  orden: "hoy emparejada por fecha",
  sin_asignar: "hoy fuera del plan, sin decidir",
};

type Props = {
  publico: PublicoDelPlan | null;
  onCerrar: () => void;
  onGuardado: (plan: PlanDelEstudio) => void;
};

export function DialogoConciliarMailchimp({ publico, onCerrar, onGuardado }: Props) {
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const filas = publico?.mailchimp ?? [];

  useEffect(() => {
    if (!publico) return;
    setValores(Object.fromEntries((publico.mailchimp ?? []).map((m) => [m.mcId, valorDe(m)])));
    setError("");
  }, [publico]);

  const guardar = async () => {
    if (!publico) return;
    setGuardando(true);
    setError("");
    try {
      const plan = await apiConciliarConMailchimp(filas.map((m) => aConciliacion(m, valores[m.mcId] ?? valorDe(m), publico)));
      onGuardado(plan);
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo guardar la conciliación."));
    } finally {
      setGuardando(false);
    }
  };

  const opciones = publico ? opcionesDelPublico(publico).map((o) => ({ value: o.value, label: o.label, textValue: o.label })) : [];
  return (
    <Dialog
      size="md"
      open={publico !== null}
      onOpenChange={(v) => { if (!v && !guardando) onCerrar(); }}
      dismissible={!guardando}
      cambiosSinGuardar={{
        cantidad: filas.filter((m) => valores[m.mcId] !== undefined && valores[m.mcId] !== valorDe(m)).length,
        guardar,
      }}
      icon={<Link2 size={16} aria-hidden />}
      title={publico ? `Conciliar ${publico.publico} con Mailchimp` : "Conciliar con Mailchimp"}
      subtitle="Para envíos armados directamente en Mailchimp: di a qué envío del plan corresponde cada campaña. Se guarda por el id de la campaña."
      footerStatus={error ? <span className="rec-conc-error" role="alert">{error}</span> : null}
      footer={(
        <>
          <PulsoButton variant="ghost" size="sm" onClick={onCerrar} disabled={guardando}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" onClick={() => void guardar()} disabled={guardando || !filas.length}>
            {guardando ? "Guardando" : "Guardar la conciliación"}
          </PulsoButton>
        </>
      )}
    >
      <ul className="rec-conc-lista" aria-label="Campañas de Mailchimp">
        {filas.map((m) => (
          <li key={m.mcId} className="rec-conc-fila">
            <span className="rec-conc-campana">
              <b>{m.titulo || m.mcId}</b>
              <span className="rec-conc-detalle">
                {[m.enviadoAt ? fechaConHora(m.enviadoAt) : "", m.enviados !== null ? `${formatoConteo(m.enviados)} enviados` : "", POR[m.por]]
                  .filter(Boolean).join(", ")}
              </span>
            </span>
            <PulsoSelect
              size="sm"
              value={valores[m.mcId] ?? valorDe(m)}
              onValueChange={(v) => setValores((prev) => ({ ...prev, [m.mcId]: v }))}
              options={opciones}
              ariaLabel={`Envío del plan para ${m.titulo || m.mcId}`}
              disabled={guardando}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
