import { CampoFecha } from "../../../../../components/CampoFecha";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { apiMonitoreoConfig, type MonitoreoConfig, type MonitoreoReportWeekday, type MonitoreoState } from "../../../../../api/client";
import {
  acreditacionPrimarySchedulePhase,
  acreditacionScheduleDraftFromPhases,
  diasEntreFechas,
  extensionesParaGuardar,
  upsertAcreditacionFieldSchedulePhase,
  type AcreditacionFieldScheduleDraft,
} from "../../telefonico/modelo/calendarioModel";
import { CALENDAR_REPORT_WEEKDAYS } from "../avance/ritmoDiario";
import { fechaCorta } from "../avance/graficosDeAvance";
import { CabeceraDeTarjeta } from "../navegacion/rotuloDePestana";
import { fmt } from "../formato";
import type { ModeloDeVentana } from "./ventanaModelo";
import { ExtensionDelCampo } from "./ExtensionDelCampo";
import "./planDeCampo.css";

type Aviso = { tono: "ok" | "error" | "info"; texto: string } | null;

function dias(n: number) {
  return `${fmt(n)} ${n === 1 ? "día" : "días"} de campo`;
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
  ventana,
  onStateChange,
}: {
  config: MonitoreoConfig | null;
  /** El plan no se compara con el campo (el avance vive en Avance); de aquí solo salen los públicos para la extensión. */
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
    // Una extensión a medio declarar no se descarta en silencio al guardar.
    const extensiones = borrador.extensions ?? [];
    if (extensionesParaGuardar(extensiones).length < extensiones.length) {
      setAviso({ tono: "error", texto: "Cada extensión necesita su nuevo cierre y al menos un público." });
      return;
    }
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
  const diasDelPlan = diasEntreFechas(borrador.startDate, borrador.endDate);

  return (
    <section className="acr-av-panel acr-plan" aria-label="Plan de campo">
      <CabeceraDeTarjeta>
        <h3>Plan de campo <span className="acr-av-tenue">Fechas y día del reporte</span></h3>
        <button type="button" className="acr-av-boton" onClick={() => { void guardar(); }} disabled={guardando}>
          {guardando ? <Loader2 size={13} className="pulso-spin" aria-hidden="true" /> : <Save size={13} aria-hidden="true" />}
          Guardar plan
        </button>
      </CabeceraDeTarjeta>
      <div className="acr-plan-cuerpo">
        <dl className="acr-plan-comparacion" data-qa-geometry-group="acreditacion-plan-comparacion" data-qa-geometry-contract="equal">
          <div data-qa-geometry-member>
            <dt>Plan</dt>
            <dd className="acr-av-num">{hayPlan && (borrador.startDate || borrador.endDate) ? rango(borrador.startDate, borrador.endDate) : "Sin declarar"}</dd>
            <small>{diasDelPlan != null ? dias(diasDelPlan) : "Se declara con los campos de abajo"}</small>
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
            <span>Día del reporte</span>
            <select value={borrador.reportWeekday} disabled={guardando} onChange={(evento) => cambiar({ reportWeekday: evento.currentTarget.value as MonitoreoReportWeekday | "" })}>
              <option value="">Sin día</option>
              {CALENDAR_REPORT_WEEKDAYS.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
            </select>
          </label>
        </div>
        <ExtensionDelCampo
          extensiones={borrador.extensions ?? []}
          publicos={(ventana?.publicos ?? []).map((item) => item.publico)}
          finDelPlan={borrador.endDate}
          disabled={guardando}
          onChange={(extensions) => cambiar({ extensions })}
        />
        {aviso ? <p className={`acr-plan-aviso is-${aviso.tono}`} role="status">{aviso.texto}</p> : null}
      </div>
    </section>
  );
}
