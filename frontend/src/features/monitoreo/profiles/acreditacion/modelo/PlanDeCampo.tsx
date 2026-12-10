import { CampoFecha } from "../../../../../components/CampoFecha";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { apiMonitoreoConfig, type MonitoreoConfig, type MonitoreoReportWeekday, type MonitoreoState } from "../../../../../api/client";
import {
  acreditacionPrimarySchedulePhase,
  acreditacionScheduleDraftFromPhases,
  positiveInteger,
  upsertAcreditacionFieldSchedulePhase,
  type AcreditacionFieldScheduleDraft,
} from "../../telefonico/modelo/calendarioModel";
import { CALENDAR_REPORT_WEEKDAYS } from "../avance/ritmoDiario";
import { fechaCorta } from "../avance/graficosDeAvance";
import { CabeceraDeTarjeta } from "../navegacion/rotuloDePestana";
import { fmt } from "../formato";
import type { ModeloDeVentana } from "./ventanaModelo";
import "./planDeCampo.css";

type Aviso = { tono: "ok" | "error" | "info"; texto: string } | null;

function semanas(n: number) {
  return `${fmt(n)} ${n === 1 ? "semana" : "semanas"}`;
}

/** «25 may a 22 jul», o lo que falte dicho en palabras. */
function rango(desde: string, hasta: string) {
  if (!desde && !hasta) return "Sin fechas";
  return `${desde ? fechaCorta(desde) : "inicio sin fecha"} a ${hasta ? fechaCorta(hasta) : "fin sin fecha"}`;
}

/**
 * Modelo › Ventana de campo, debajo de las fases: el plan declarado y el
 * formulario para declararlo. El Modelo solo declara; lo ejecutado se lee en
 * Avance (decisión del 10-12).
 */
export function PlanDeCampo({
  config,
  onStateChange,
}: {
  config: MonitoreoConfig | null;
  /** Se acepta por compatibilidad con el montaje; el plan ya no se compara con el campo (el avance vive en Avance). */
  ventana?: ModeloDeVentana;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const fases = config?.strategy_phases;
  const [borrador, setBorrador] = useState<AcreditacionFieldScheduleDraft>(() => acreditacionScheduleDraftFromPhases(fases ?? []));
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  useEffect(() => {
    setBorrador(acreditacionScheduleDraftFromPhases(fases ?? []));
  }, [fases]);

  if (!config) return null;

  const cambiar = (parche: Partial<AcreditacionFieldScheduleDraft>) => {
    setBorrador((actual) => ({ ...actual, ...parche }));
    setAviso(null);
  };

  const guardar = async () => {
    setGuardando(true);
    setAviso({ tono: "info", texto: "Guardando el plan…" });
    try {
      const resultado = await apiMonitoreoConfig({ ...config, strategy_phases: upsertAcreditacionFieldSchedulePhase(config.strategy_phases ?? [], borrador) });
      onStateChange?.(resultado.state);
      setBorrador(acreditacionScheduleDraftFromPhases(resultado.config.strategy_phases ?? []));
      setAviso({ tono: "ok", texto: "Plan guardado." });
    } catch (error) {
      setAviso({ tono: "error", texto: (error as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  // Sin fase guardada el borrador trae "Semana 1, 1 semana" por omisión: eso no es un plan declarado.
  const hayPlan = Boolean(acreditacionPrimarySchedulePhase(fases ?? []));
  const finSemana = borrador.startWeek + borrador.durationWeeks - 1;

  return (
    <section className="acr-av-panel acr-plan" aria-label="Plan de campo">
      <CabeceraDeTarjeta>
        <h3>Plan de campo <span className="acr-av-tenue">Fechas, semanas y día del reporte</span></h3>
        <button type="button" className="acr-av-boton" onClick={() => { void guardar(); }} disabled={guardando}>
          {guardando ? <Loader2 size={13} className="pulso-spin" aria-hidden="true" /> : <Save size={13} aria-hidden="true" />}
          Guardar plan
        </button>
      </CabeceraDeTarjeta>
      <div className="acr-plan-cuerpo">
        <dl className="acr-plan-comparacion" data-qa-geometry-group="acreditacion-plan-comparacion" data-qa-geometry-contract="equal">
          <div data-qa-geometry-member>
            <dt>Plan</dt>
            <dd className="acr-av-num">{!hayPlan ? "Sin declarar" : borrador.durationWeeks === 1 ? `Semana ${fmt(borrador.startWeek)}` : `Semanas ${fmt(borrador.startWeek)} a ${fmt(finSemana)}`}</dd>
            <small>{hayPlan ? `${rango(borrador.startDate, borrador.endDate)}, ${semanas(borrador.durationWeeks)}` : "Se declara con los campos de abajo"}</small>
          </div>
          <div data-qa-geometry-member>
            <dt>Día del reporte</dt>
            <dd>{CALENDAR_REPORT_WEEKDAYS.find((opcion) => opcion.value === borrador.reportWeekday)?.label ?? "Sin día"}</dd>
            <small>{borrador.reportWeekday ? "El corte semanal se lee ese día" : "Se elige con los campos de abajo"}</small>
          </div>
        </dl>
        <div className="acr-plan-formulario" role="group" aria-label="Declarar el plan">
          <label>
            <span>Inicio del campo</span>
            <CampoFecha value={borrador.startDate} disabled={guardando} onChange={(valor) => cambiar({ startDate: valor })} />
          </label>
          <label>
            <span>Fin del campo</span>
            <CampoFecha min={borrador.startDate || undefined} value={borrador.endDate} disabled={guardando} onChange={(valor) => cambiar({ endDate: valor })} />
          </label>
          <label>
            <span>Semana de inicio</span>
            <input type="number" min={1} value={borrador.startWeek} disabled={guardando} onChange={(evento) => cambiar({ startWeek: positiveInteger(evento.currentTarget.value, 1) })} />
          </label>
          <label>
            <span>Duración en semanas</span>
            <input type="number" min={1} value={borrador.durationWeeks} disabled={guardando} onChange={(evento) => cambiar({ durationWeeks: positiveInteger(evento.currentTarget.value, 1) })} />
          </label>
          <label>
            <span>Día del reporte</span>
            <select value={borrador.reportWeekday} disabled={guardando} onChange={(evento) => cambiar({ reportWeekday: evento.currentTarget.value as MonitoreoReportWeekday | "" })}>
              <option value="">Sin día</option>
              {CALENDAR_REPORT_WEEKDAYS.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
            </select>
          </label>
        </div>
        {aviso ? <p className={`acr-plan-aviso is-${aviso.tono}`} role="status">{aviso.texto}</p> : null}
      </div>
    </section>
  );
}
