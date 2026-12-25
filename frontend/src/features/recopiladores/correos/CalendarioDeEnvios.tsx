// Material de campo > Correo > Preparación > Envíos: el calendario de la campaña (ADR 0155 §5, ADR 0165).
//
// La invitación y los recordatorios en semanas de lunes a domingo; con el switch, también los envíos de las otras
// campañas del estudio. Elegir un día con un envío lo abre en el detalle de al lado: aquí las fechas se leen.
//
// Contrato de Superficie: C1, panel intrínseco; C2, las celdas de día comparten alto mínimo y un día con varios envíos
// crece sin mover a sus vecinos de columna; C3, sin fechas el vacío vive en su caja con su causa; C4, la grilla ocupa
// el ancho y el scroll vertical es del panel de la pestaña.

import { useMemo, useState } from "react";

import type { CronogramaDeEnvios as Cronograma } from "../../../api/materialCorreoCronograma";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { AlertTriangle, CalendarDays } from "../../../vendor/lucide-react";
import { rangoDeFechas } from "../../../lib/formatoFecha";
import type { LecturaDelEnvio } from "./estadoDelEnvio";
import { calendarioDeLaCampana, DIAS_DE_LA_SEMANA, fechaCorta, ROTULO_DE_ESTADO } from "./modeloCalendarioDeEnvios";
import "./calendarioDeEnvios.css";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"] as const;

type Props = {
  /** `campaign_id` de la campaña (sin el prefijo `correo.`). */
  campaignId: string;
  /** El cronograma del estudio con los envíos de esta campaña al día; `null` si todavía no se lee. */
  cronograma: Cronograma | null;
  error: string;
  lecturas: ReadonlyMap<string, LecturaDelEnvio>;
  hoy: string;
  elegido: string;
  onElegir: (sendId: string) => void;
};

export function CalendarioDeEnvios({ campaignId, cronograma, error, lecturas, hoy, elegido, onElegir }: Props) {
  const [verOtras, setVerOtras] = useState(false);
  const cal = useMemo(
    () => (cronograma ? calendarioDeLaCampana(cronograma, campaignId, { verOtras, hoy, lecturas }) : null),
    [cronograma, campaignId, verOtras, hoy, lecturas],
  );
  const estados = (["exportado", "vencido", "planificado"] as const).filter((k) => cal?.propios.some((e) => e.estado === k));

  return (
    <Panel
      className="rec-calenv-panel"
      aria-label="Calendario de envíos"
      title={<><CalendarDays size={16} aria-hidden /> {cal?.semanas.length ? rangoDeFechas(cal.semanas[0][0].fecha, cal.semanas[cal.semanas.length - 1][6].fecha) : "Calendario"}</>}
      actions={cal && cal.otrasCampanas > 0 ? (
        <PulsoSwitch size="sm" checked={verOtras} onCheckedChange={setVerOtras} label="Otras campañas del estudio" />
      ) : undefined}
      data-qa-geometry-member
    >
      {error ? (
        <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
          <EstadoVacio tamano="normal" icono={<AlertTriangle size={20} aria-hidden />} titulo="No se pudo leer el calendario" descripcion={error} />
        </div>
      ) : null}
      {cal ? (
        <>
          {cal.semanas.length ? (
            <>
              <div className="rec-calenv-grilla" role="grid" aria-label="Calendario de envíos de la campaña" data-qa-geometry-group="material-campo/correo/entrega/calendario/semanas" data-qa-geometry-contract="intrinsic">
                <div className="rec-calenv-cabecera" role="row">
                  {DIAS_DE_LA_SEMANA.map((d) => <span key={d} role="columnheader">{d}</span>)}
                </div>
                {cal.semanas.map((semana) => (
                  <div key={semana[0].fecha} className="rec-calenv-semana" role="row" data-qa-geometry-member>
                    {semana.map((d) => {
                      const propio = d.envios.find((e) => e.propio);
                      const actual = d.envios.some((e) => e.propio && e.sendId === elegido);
                      const clase = ["rec-calenv-dia", d.esHoy ? "is-hoy" : "", d.pasado ? "is-pasado" : "", d.finDeSemana ? "is-fin" : "", d.eventos.length ? "is-evento" : "", actual ? "is-elegido" : ""].filter(Boolean).join(" ");
                      const contenido = (
                        <>
                          <span className="rec-calenv-numero">{d.dia === 1 || d === cal.semanas[0][0] ? `${d.dia} ${MESES[d.mes - 1] ?? ""}` : d.dia}</span>
                          {d.eventos.map((nombre) => <span key={nombre} className="rec-calenv-evento" title={nombre}>{nombre}</span>)}
                          {d.envios.map((e) => (
                            <span key={`${e.campana}/${e.sendId}`} className="rec-calenv-envio" data-estado={e.estado ?? "otra"} title={e.propio ? e.label : `${e.campana}: ${e.label}`}>
                              {e.propio ? e.label : `${e.campana}: ${e.label}`}
                            </span>
                          ))}
                        </>
                      );
                      return propio ? (
                        <button
                          key={d.fecha}
                          type="button"
                          role="gridcell"
                          aria-selected={actual}
                          aria-label={`${fechaCorta(d.fecha)}${d.eventos.length ? `, ${d.eventos.join(", ")}` : ""}, ${d.envios.map((e) => (e.propio ? e.label : `${e.campana}: ${e.label}`)).join(", ")}`}
                          className={clase}
                          onClick={() => onElegir(propio.sendId)}
                        >
                          {contenido}
                        </button>
                      ) : <div key={d.fecha} role="gridcell" className={clase}>{contenido}</div>;
                    })}
                  </div>
                ))}
              </div>
              <ul className="rec-calenv-leyenda" aria-label="Estado de cada envío">
                {estados.map((k) => (
                  <li key={k}><span className="rec-calenv-muestra" data-estado={k} aria-hidden />{ROTULO_DE_ESTADO[k]}</li>
                ))}
                {verOtras ? <li><span className="rec-calenv-muestra" data-estado="otra" aria-hidden />Otra campaña del estudio</li> : null}
                {cal.semanas.some((s) => s.some((d) => d.eventos.length)) ? <li><span className="rec-calenv-muestra is-evento" aria-hidden />Fecha del calendario académico</li> : null}
              </ul>
            </>
          ) : (
            <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
              <EstadoVacio
                tamano="normal"
                icono={<CalendarDays size={20} aria-hidden />}
                titulo={cal.campanaAusente ? "La campaña no figura en el cronograma" : "Ningún envío tiene fecha"}
                descripcion={cal.campanaAusente ? "Se vuelve a leer con Actualizar." : "El plan de envíos pone la fecha de todos a la vez."}
              />
            </div>
          )}
        </>
      ) : null}
    </Panel>
  );
}
