// Material de campo > Correo > Preparación > Envíos: los envíos de la campaña como tabla (propuesta M3 del
// diagnóstico del correo, 2026-12-10). Una fila por envío con su fecha, a quién va, a cuántas personas llega hoy
// (R4), su estado en un solo vocabulario (R3) y lo que le falta para salir, cada cosa con un enlace a la etapa donde
// se resuelve. Arriba, cuándo se leyó por última vez quién respondió y el botón para volver a leerlo (D3, decisión de
// Gonzalo del 2026-12-10).
//
// Contrato de Superficie: C1, panel intrínseco "Envíos de la campaña"; C2, columnas de ancho declarado y la de lo que
// falta crece hacia abajo sin mover a las demás; C3, sin envíos el vacío vive en el panel; C4, la tabla se desplaza
// de lado dentro de su marco en ventanas angostas.

import { useNavigate } from "react-router-dom";

import type { EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaConHora } from "../../../lib/formatoFecha";
import { AlertTriangle, RefreshCw, Send } from "../../../vendor/lucide-react";
import { leerEnvio, type FaltaDelEnvio, type LecturaDelEnvio } from "./estadoDelEnvio";
import { cuantoFalta, fechaCorta } from "./modeloCalendarioDeEnvios";
import { aQuienVa } from "./modeloEnvios";
import { paraActualizar, useQuienRespondioAlDia } from "./useQuienRespondioAlDia";
import "../../../components/kit-table.css";
import "./tablaDeEnvios.css";

export type HrefsDeEnvios = Readonly<Record<FaltaDelEnvio["clave"], string>> & { respuestas: string };

type Props = {
  estado: EstadoDeLaRuta;
  lecturas: ReadonlyMap<string, LecturaDelEnvio>;
  hoy: string;
  hrefs: HrefsDeEnvios;
  /** Volver a leer el estado de la campaña (tras actualizar quién respondió). */
  onReleer: () => void;
};

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function TablaDeEnvios({ estado, lecturas, hoy, hrefs, onReleer }: Props) {
  const navigate = useNavigate();
  const al = useQuienRespondioAlDia(estado, onReleer);
  const conRecordatorios = estado.envios.some((s) => s.kind === "recordatorio");
  const mailchimp = estado.plataforma !== "surveymonkey";
  const para = paraActualizar(estado);
  const leido = estado.contactos.leido_en;

  const lectura = conRecordatorios && mailchimp ? (
    <span className="rec-tabenv-lectura">
      <span className="rec-tabenv-lectura-texto">
        Quién respondió: {leido ? `leído ${fechaConHora(leido)}` : "nunca se leyó"}
      </span>
      {para.puede ? (
        <PulsoButton variant="secondary" size="sm" disabled={al.actualizando} onClick={() => void al.actualizar()}>
          <RefreshCw size={14} aria-hidden /> {al.actualizando ? "Leyendo" : "Actualizar"}
        </PulsoButton>
      ) : (
        <PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefs.respuestas)} title={para.motivo}>
          Elegir la encuesta
        </PulsoButton>
      )}
    </span>
  ) : null;

  return (
    <Panel
      className="rec-tabenv"
      aria-label="Envíos de la campaña"
      title={<><Send size={16} aria-hidden /> Envíos de la campaña</>}
      actions={lectura}
      data-qa-geometry-member
    >
      {al.error ? <p className="rec-tabenv-error" role="alert">{al.error}</p> : null}
      {estado.envios.length ? (
        <div className="pulso-table-scroll rec-tabenv-marco">
          <table className="pulso-table rec-tabenv-tabla">
            <colgroup>
              <col className="rec-tabenv-c-envio" />
              <col className="rec-tabenv-c-fecha" />
              <col className="rec-tabenv-c-quien" />
              <col className="rec-tabenv-c-llega" />
              <col className="rec-tabenv-c-estado" />
              <col className="rec-tabenv-c-falta" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Envío</th>
                <th scope="col">Fecha</th>
                <th scope="col">A quién</th>
                <th scope="col" data-tipo="cifra">Llega a</th>
                <th scope="col">Estado</th>
                <th scope="col">Lo que falta</th>
              </tr>
            </thead>
            <tbody>
              {estado.envios.map((s) => {
                const l = lecturas.get(s.send_id) ?? null;
                const fecha = ES_FECHA.test(s.date) ? s.date : "";
                const yaSalio = l?.estado === "enviado" || l?.estado === "medido";
                return (
                  <tr key={s.send_id}>
                    <td title={s.label}><b>{s.label}</b></td>
                    <td>
                      {fecha ? fechaCorta(fecha) : "Sin fecha"}
                      {fecha && !yaSalio ? <span className="rec-tabenv-suave">, {cuantoFalta(fecha, hoy)}</span> : null}
                    </td>
                    <td title={aQuienVa(s, mailchimp ? "mailchimp" : "surveymonkey")}>{aQuienVa(s, mailchimp ? "mailchimp" : "surveymonkey")}</td>
                    <td data-tipo="cifra" className={s.llega_a.personas == null ? "rec-tabenv-suave" : undefined}>{l?.llegaA ?? ""}</td>
                    <td>{l ? <EstadoChip label={l.rotulo} tone={l.tono} /> : null}</td>
                    <td className="rec-tabenv-falta">
                      {l && (l.falta.length || l.avisos.length) ? (
                        <ul>
                          {l.avisos.map((a) => (
                            <li key={a.clave} className="is-aviso"><AlertTriangle size={13} aria-hidden /> {a.texto}</li>
                          ))}
                          {l.falta.map((f) => (
                            <li key={f.clave}>
                              <a
                                href={hrefs[f.clave]}
                                onClick={(ev) => { ev.preventDefault(); navigate(hrefs[f.clave]); }}
                              >
                                {f.texto}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : yaSalio ? null : <span className="rec-tabenv-suave">Nada, puede salir</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rec-tabenv-suave">La campaña no tiene envíos.</p>
      )}
    </Panel>
  );
}
