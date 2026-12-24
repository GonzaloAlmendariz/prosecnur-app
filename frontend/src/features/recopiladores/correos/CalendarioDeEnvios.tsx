// Material de campo > Correo > Entrega > Calendario de envíos (ADR 0155 §5, prototipo v42 `correo.entrega.calendario`).
//
// La invitación y los recordatorios de la campaña en semanas de lunes a domingo; con el switch, también los envíos de
// las otras campañas del estudio. Se elige un día para ver su envío. Las fechas se ponen en el panel Envíos del editor
// (el editor no se toca, decisión de Gonzalo del 01.12): aquí se leen y se enlaza allá.
//
// Contrato de Superficie: C1, cada panel declara su grupo intrínseco; C2, las celdas de día comparten alto mínimo y un
// día con varios envíos crece sin mover a sus vecinos de columna; C3, sin fechas el vacío vive en su caja con su
// causa; C4, la grilla ocupa el ancho y el scroll vertical es del panel de la pestaña.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { apiMaterialCorreoCronograma, type CronogramaDeEnvios as Cronograma } from "../../../api/materialCorreoCronograma";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { AlertTriangle, CalendarDays, Send } from "../../../vendor/lucide-react";
import {
  calendarioDeLaCampana, cuantoFalta, DIAS_DE_LA_SEMANA, diaInicial, fechaCorta, fechaLocal, ROTULO_DE_ESTADO,
  type EnvioDelCalendario, type EstadoDelEnvio,
} from "./modeloCalendarioDeEnvios";
import { leerEnvio, type LecturaDelEnvio } from "./estadoDelEnvio";
import { TablaDeEnvios, type HrefsDeEnvios } from "./TablaDeEnvios";
import "./calendarioDeEnvios.css";
import { fechaConHora, rangoDeFechas } from "../../../lib/formatoFecha";
import { Fecha } from "../../../components/Fecha";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"] as const;

type Lectura = { fase: "leyendo" } | { fase: "error"; causa: string } | { fase: "lista"; cronograma: Cronograma };

type Props = {
  /** `campaign_id` de la campaña (sin el prefijo `correo.`). */
  campaignId: string;
  exportados?: Readonly<Record<string, string>>;
  /** Dirección del panel Envíos del editor, donde se ponen las fechas y se agregan recordatorios. */
  hrefEnvios: string;
  /** Dónde se resuelve cada cosa que le falta a un envío; con ellas, arriba va la tabla de envíos (M3). */
  hrefs?: HrefsDeEnvios;
  onListo?: (listo: boolean) => void;
};

const TONO: Readonly<Record<EstadoDelEnvio, "success" | "warn" | "neutral">> = {
  exportado: "success",
  vencido: "warn",
  planificado: "neutral",
};

function horaDeExportacion(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return fechaConHora(d);
}

export function CalendarioDeEnvios({ campaignId, exportados, hrefEnvios, hrefs, onListo }: Props) {
  const navigate = useNavigate();
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [verOtras, setVerOtras] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);
  const hoy = fechaLocal(new Date());

  const leer = useCallback(async () => {
    try {
      setLectura({ fase: "lista", cronograma: await apiMaterialCorreoCronograma() });
    } catch (e) {
      setLectura({ fase: "error", causa: e instanceof Error && e.message ? e.message : "No se pudo leer el calendario." });
    }
  }, []);
  useEffect(() => { void leer(); }, [leer]);

  // El estado de cada envío (R3): de la misma lectura que Envío por Mailchimp. Si no se puede leer, el calendario
  // sigue con lo que sabe del registro (exportado, fecha pasada o planificado).
  const [ruta, setRuta] = useState<EstadoDeLaRuta | null>(null);
  const leerRuta = useCallback(async () => {
    try { setRuta(await apiEstadoDeLaRuta(campaignId)); } catch { setRuta(null); }
  }, [campaignId]);
  useEffect(() => { void leerRuta(); }, [leerRuta]);
  const lecturas = useMemo(() => {
    const m = new Map<string, LecturaDelEnvio>();
    if (!ruta) return m;
    const ahora = new Date();
    for (const s of ruta.envios) m.set(s.send_id, leerEnvio(ruta, s, { hoy, ahora, exportadoEn: exportados?.[s.send_id] ?? null }));
    return m;
  }, [ruta, hoy, exportados]);
  useEffect(() => { onListo?.(lectura.fase !== "leyendo"); }, [lectura.fase, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  const cal = useMemo(
    () => (lectura.fase === "lista" ? calendarioDeLaCampana(lectura.cronograma, campaignId, { exportados, verOtras, hoy, lecturas }) : null),
    [lectura, campaignId, exportados, verOtras, hoy, lecturas],
  );
  // El detalle se abre al elegir un día o un envío: la lista de la derecha ya dice cuándo sale cada uno (M17).
  // Sin un día elegido se muestra el del próximo envío (o el último si ya salieron todos): el detalle nunca queda vacío.
  const dia = elegido ?? (cal ? diaInicial(cal, hoy) : null);
  const delDia = cal?.semanas.flat().find((d) => d.fecha === dia) ?? null;
  const propios = useMemo(
    () => (cal ? cal.semanas.flat().flatMap((d) => d.envios).filter((e) => e.propio) : []),
    [cal],
  );

  const irAEnvios = (
    <PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefEnvios)}>
      Abrir Envíos
    </PulsoButton>
  );

  return (
    <>
    {hrefs && ruta ? (
      <TablaDeEnvios estado={ruta} lecturas={lecturas} hoy={hoy} hrefs={hrefs} onReleer={() => { void leerRuta(); }} />
    ) : null}
    <div className="rec-calenv" data-qa-geometry-group="material-campo/correo/entrega/calendario/paneles" data-qa-geometry-contract="intrinsic">
      <Panel
        className="rec-calenv-panel"
        aria-label="Calendario de envíos"
        // El periodo que muestra la grilla va en la fila de "Abrir Envíos": como las tarjetas vecinas, el panel
        // abre con su ícono y su nombre, y la acción no queda sola en una fila vacía.
        title={cal?.semanas.length ? (
          <><CalendarDays size={16} aria-hidden /> {rangoDeFechas(cal.semanas[0][0].fecha, cal.semanas[cal.semanas.length - 1][6].fecha)}</>
        ) : undefined}
        actions={irAEnvios}
        data-qa-geometry-member
      >
        {lectura.fase === "leyendo" ? <p className="rec-calenv-nota" role="status">Leyendo el calendario</p> : null}
        {lectura.fase === "error" ? (
          <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
            <EstadoVacio tamano="normal" icono={<AlertTriangle size={20} aria-hidden />} titulo="No se pudo leer el calendario" descripcion={lectura.causa} />
          </div>
        ) : null}
        {cal ? (
          <>
            {cal.otrasCampanas > 0 ? (
              <div className="rec-calenv-barra">
                <PulsoSwitch
                  size="sm"
                  checked={verOtras}
                  onCheckedChange={setVerOtras}
                  label="Ver los envíos de las otras campañas del estudio"
                />
              </div>
            ) : null}
            {cal.semanas.length ? (
              <>
                <div className="rec-calenv-grilla" role="grid" aria-label="Calendario de envíos de la campaña" data-qa-geometry-group="material-campo/correo/entrega/calendario/semanas" data-qa-geometry-contract="intrinsic">
                  <div className="rec-calenv-cabecera" role="row">
                    {DIAS_DE_LA_SEMANA.map((d) => <span key={d} role="columnheader">{d}</span>)}
                  </div>
                  {cal.semanas.map((semana) => (
                    <div key={semana[0].fecha} className="rec-calenv-semana" role="row" data-qa-geometry-member>
                      {semana.map((d) => (
                        <button
                          key={d.fecha}
                          type="button"
                          role="gridcell"
                          aria-selected={d.fecha === dia}
                          aria-label={`${fechaCorta(d.fecha)}${d.eventos.length ? `, ${d.eventos.join(", ")}` : ""}${d.envios.length ? `, ${d.envios.map((e) => e.propio ? e.label : `${e.campana}: ${e.label}`).join(", ")}` : ", sin envíos"}`}
                          className={["rec-calenv-dia", d.esHoy ? "is-hoy" : "", d.pasado ? "is-pasado" : "", d.finDeSemana ? "is-fin" : "", d.eventos.length ? "is-evento" : "", d.fecha === dia ? "is-elegido" : ""].filter(Boolean).join(" ")}
                          onClick={() => setElegido(d.fecha)}
                        >
                          <span className="rec-calenv-numero">{d.dia === 1 || d === cal.semanas[0][0] ? `${d.dia} ${MESES[d.mes - 1] ?? ""}` : d.dia}</span>
                          {d.eventos.map((nombre) => (
                            <span key={nombre} className="rec-calenv-evento" title={nombre}>{nombre}</span>
                          ))}
                          {d.envios.map((e) => (
                            <span key={`${e.campana}/${e.sendId}`} className="rec-calenv-envio" data-estado={e.estado ?? "otra"} title={e.propio ? e.label : `${e.campana}: ${e.label}`}>
                              {e.propio ? e.label : `${e.campana}: ${e.label}`}
                            </span>
                          ))}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                <ul className="rec-calenv-leyenda" aria-label="Estado de cada envío">
                  {(["exportado", "vencido", "planificado"] as const).map((k) => (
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
                  descripcion={cal.campanaAusente
                    ? "El cronograma del estudio no trae esta campaña. Se vuelve a leer al entrar de nuevo."
                    : "La fecha prevista de la invitación y de cada recordatorio se pone en el panel Envíos del editor."}
                />
              </div>
            )}
            {cal.sinFecha.length && cal.semanas.length ? (
              <p className="rec-calenv-nota">
                Sin fecha prevista: {cal.sinFecha.map((s) => s.label).join(", ")}. Se fecha en el panel Envíos del editor.
              </p>
            ) : null}
          </>
        ) : null}
      </Panel>
      {cal && cal.semanas.length ? (
        <div className="rec-calenv-columna">
        {dia ? (
        <Panel
          className="rec-calenv-detalle"
          title={<><Send size={16} aria-hidden /> {fechaCorta(dia)}</>}
          data-qa-geometry-member
        >
          {delDia && delDia.envios.length ? (
            <ul className="rec-calenv-envios">
              {delDia.envios.map((e) => <DetalleDelEnvio key={`${e.campana}/${e.sendId}`} envio={e} />)}
            </ul>
          ) : (
            <p className="rec-calenv-nota">Sin envíos de esta campaña ese día.</p>
          )}
        </Panel>
        ) : null}
        {/* Los envíos de la campaña en orden (revamp 2026-12-08); con la tabla de envíos arriba (M3) la repetiría. */}
        {!hrefs ? (
          <Panel className="rec-calenv-todos" title={<><CalendarDays size={16} aria-hidden /> Envíos de la campaña</>} data-qa-geometry-member>
            <ol className="rec-calenv-lista">
              {propios.map((e) => (
                <li key={e.sendId}>
                  <button type="button" className={`rec-calenv-item${e.fecha === dia ? " is-elegido" : ""}`} onClick={() => setElegido(e.fecha)}>
                    <span className="rec-calenv-item-nombre" title={e.label}>{e.label}</span>
                    <span className="rec-calenv-item-fecha">
                      {fechaCorta(e.fecha)}
                      {e.estado !== "exportado" ? <span className="rec-calenv-item-falta">, {cuantoFalta(e.fecha, hoy)}</span> : null}
                    </span>
                    {e.estado ? <EstadoChip label={ROTULO_DE_ESTADO[e.estado]} tone={TONO[e.estado]} /> : null}
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
        ) : null}
        </div>
      ) : null}
    </div>
    </>
  );
}

function DetalleDelEnvio({ envio }: { envio: EnvioDelCalendario }) {
  return (
    <li className="rec-calenv-ficha">
      <div className="rec-calenv-ficha-cabeza">
        <b>{envio.propio ? envio.label : `${envio.campana}: ${envio.label}`}</b>
        {envio.lectura ? <EstadoChip label={envio.lectura.rotulo} tone={envio.lectura.tono} /> : envio.estado ? <EstadoChip label={ROTULO_DE_ESTADO[envio.estado]} tone={TONO[envio.estado]} /> : <EstadoChip label="Otra campaña del estudio" tone="neutral" />}
      </div>
      <dl className="rec-calenv-datos">
        <dt>Fecha prevista</dt><dd><Fecha valor={envio.fecha}>{fechaCorta(envio.fecha)}</Fecha></dd>
        {envio.destinatarios ? <><dt>Destinatarios</dt><dd>{envio.destinatarios.replace(/^Destinatarios:\s*/, "")}</dd></> : null}
        {envio.exportadoEn ? <><dt>Exportado</dt><dd>{horaDeExportacion(envio.exportadoEn)}</dd></> : null}
      </dl>
      {envio.estado === "vencido" ? (
        <p className="rec-calenv-aviso">La fecha prevista ya pasó y el envío no salió. Si salió por otra vía, se actualiza su fecha en Envíos.</p>
      ) : null}
    </li>
  );
}
