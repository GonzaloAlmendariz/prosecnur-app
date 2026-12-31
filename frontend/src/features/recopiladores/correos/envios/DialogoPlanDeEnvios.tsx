// Plan de envíos: `?…&pestana=calendario&panel=correo-plan`. Tres datos ponen la fecha de todos los envíos que no han
// salido; a la vista queda qué cambia en cada uno antes de aplicarlo.

import { useEffect, useId, useMemo, useState } from "react";

import type { EventoDelCalendario } from "../../../../api/materialCorreoCronograma";
import type { MailPlatform, MailSend } from "../../../../api/materialMail";
import { CampoFecha } from "../../../../components/CampoFecha";
import { Dialog } from "../../../../components/Dialog";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { fechaDia } from "../../../../lib/formatoFecha";
import { CalendarDays } from "../../../../vendor/lucide-react";
import { PANEL_CORREO_PLAN } from "../panelesCorreos";
import {
  DIAS_ENTRE_ENVIOS, MAX_RECORDATORIOS, aplicarPlan, cambiosDelPlan, motivoParaEvitar, planInicial,
  type CambioDelPlan, type PlanDeEnvios,
} from "./planDeEnvios";

type Props = {
  envios: readonly MailSend[];
  salidas: ReadonlyMap<string, string>;
  eventos: readonly EventoDelCalendario[];
  hoy: string;
  asunto: string | null;
  plataforma: MailPlatform | null;
  onAplicar: (envios: MailSend[]) => void;
};

const DETALLE: Readonly<Record<CambioDelPlan["tipo"], (c: CambioDelPlan) => string>> = {
  salio: () => "Enviado",
  igual: () => "Sin cambio",
  nuevo: () => "Nuevo",
  se_quita: () => "Se quita",
  cambia: (c) => (c.antes ? `Antes, ${fechaDia(c.antes)}` : "Sin fecha hasta ahora"),
};

const COLUMNAS: PulsoTableColumna<CambioDelPlan>[] = [
  { id: "envio", encabezado: "Envío", ancho: 170, celda: (c) => (c.tipo === "se_quita" ? <s>{c.label}</s> : <b>{c.label}</b>) },
  { id: "fecha", encabezado: "Fecha", ancho: 130, celda: (c) => (c.despues ? fechaDia(c.despues) : "") },
  { id: "cambio", encabezado: "Cambio", ancho: 200, celda: (c) => DETALLE[c.tipo](c) },
];

export function DialogoPlanDeEnvios({ envios, salidas, eventos, hoy, asunto, plataforma, onAplicar }: Props) {
  const { abierto, cerrar } = usePanelDireccionable(PANEL_CORREO_PLAN);
  const id = useId();
  const [plan, setPlan] = useState<PlanDeEnvios>(() => planInicial(envios, salidas));
  // Se parte del plan que ya tiene la campaña cada vez que se abre.
  useEffect(() => {
    if (abierto) setPlan(planInicial(envios, salidas));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  const siguiente = useMemo(
    () => aplicarPlan(envios, plan, { salidos: salidas, eventos, hoy, asunto, plataforma }),
    [envios, plan, salidas, eventos, hoy, asunto, plataforma],
  );
  const cambios = useMemo(() => cambiosDelPlan(envios, siguiente, salidas), [envios, siguiente, salidas]);
  const cambia = cambios.some((c) => c.tipo !== "salio" && c.tipo !== "igual");
  const invitacionSalio = salidas.has("invitacion");
  const minimo = envios.filter((e) => e.kind === "recordatorio" && salidas.has(e.send_id)).length;
  const motivo = !plan.inicio ? "Falta la fecha de la invitación" : !cambia ? "El plan ya es el de la campaña" : "";
  const aviso = invitacionSalio || !plan.inicio ? "" : plan.inicio < hoy ? "La fecha ya pasó" : motivoParaEvitar(plan.inicio, eventos);
  const cuantos = Array.from({ length: MAX_RECORDATORIOS - minimo + 1 }, (_, i) => minimo + i);

  return (
    <Dialog
      panel={PANEL_CORREO_PLAN}
      size="md"
      icon={<CalendarDays size={16} />}
      title="Plan de envíos"
      footerStatus={motivo || undefined}
      footer={(
        <>
          <PulsoButton variant="ghost" size="sm" onClick={cerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={Boolean(motivo)} title={motivo || undefined} onClick={() => onAplicar(siguiente)}>
            Aplicar el plan
          </PulsoButton>
        </>
      )}
    >
      <div className="rec-envplan">
        <div className="rec-envplan-campos">
          <span className="rec-envdet-campo">
            <span className="rec-mail-campo-rotulo">Fecha de la invitación</span>
            {invitacionSalio
              ? <span className="rec-envplan-fijo">{plan.inicio ? fechaDia(plan.inicio) : "Enviada"}</span>
              : <CampoFecha value={plan.inicio} onChange={(inicio) => setPlan((p) => ({ ...p, inicio }))} aria-label="Fecha de la invitación" />}
          </span>
          <span className="rec-envdet-campo">
            <label className="rec-mail-campo-rotulo" htmlFor={`${id}-n`}>Recordatorios</label>
            <PulsoSelect id={`${id}-n`} value={String(plan.recordatorios)} onValueChange={(v) => setPlan((p) => ({ ...p, recordatorios: Number(v) }))}
              options={cuantos.map((n) => ({ value: String(n), label: n === 0 ? "Ninguno" : String(n) }))} />
          </span>
          <span className="rec-envdet-campo">
            <label className="rec-mail-campo-rotulo" htmlFor={`${id}-d`}>Días entre envíos</label>
            <PulsoSelect id={`${id}-d`} value={String(plan.dias)} onValueChange={(v) => setPlan((p) => ({ ...p, dias: Number(v) }))}
              options={DIAS_ENTRE_ENVIOS.map((n) => ({ value: String(n), label: `${n} días` }))} />
          </span>
        </div>
        {aviso ? <p className="rec-envdet-aviso" role="status">{aviso}.</p> : null}
        <PulsoSwitch
          size="sm"
          checked={plan.sinFinDeSemana}
          onCheckedChange={(sinFinDeSemana) => setPlan((p) => ({ ...p, sinFinDeSemana }))}
          label={eventos.length ? "Evitar fines de semana y fechas del calendario académico" : "Evitar fines de semana"}
        />
        <PulsoTable ariaLabel="Fechas del plan" columnas={COLUMNAS} filas={cambios} idDeFila={(c) => c.sendId} />
      </div>
    </Dialog>
  );
}
