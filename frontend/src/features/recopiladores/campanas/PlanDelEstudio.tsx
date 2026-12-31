// Calendario del estudio: los envíos de correo de cada público y los cortes de supervisión en una línea de tiempo común
// (Gonzalo 10-12: "no siento que tan bien integradas estén todas las campañas entre sí, ni una vista panorámica").
//
// Una fila por público con sus envíos (lo que Mailchimp ya envió según la última lectura de Monitoreo, lo listo, lo
// previsto y lo que pasó de fecha sin envío registrado) y las rondas enviadas fuera del plan; después, una por campaña
// telefónica con sus cortes. Lo que falta resolver está en Pendientes, arriba en la portada (ADR 0169).
//
// Contrato de Superficie: C1 `material-campo/plan-del-estudio` (intrinsic); C2 la línea tiene el ancho del panel
// y cada fila su alto fijo; C3 mientras se lee, el panel ya tiene una fila por público y el error va en ese mismo
// espacio; C5 sin fechas, la línea no se pinta y una frase lo dice.

import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { Panel } from "../../../components/Panel";
import { fechaConHora, fechaCorta, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { CalendarRange } from "../../../vendor/lucide-react";
import { lunesDelRango, modeloDelPlan, posicionEn, type FilaDelPublico, type TonoDeHito } from "./modeloPlanDelEstudio";
import type { LecturaDelPlan } from "./usePlanDelEstudio";
import "./planDelEstudio.css";
import { Fecha } from "../../../components/Fecha";

/** Un corte generado se pinta como un envío hecho, y uno por generar como una fecha pasada. */
const LEYENDA: { tono: TonoDeHito; texto: string; conCortes?: string; soloCortes?: string }[] = [
  { tono: "enviado", texto: "Enviado", conCortes: "Enviado, o base del corte generada", soloCortes: "Base generada" },
  { tono: "listo", texto: "Listo en Mailchimp o exportado" },
  { tono: "previsto", texto: "Previsto" },
  { tono: "pasado", texto: "Fecha pasada sin envío registrado", conCortes: "Fecha pasada sin envío o sin base generada", soloCortes: "Base por generar" },
  { tono: "sin_conciliar", texto: "Fecha pasada, sin conciliar con lo enviado fuera de la app" },
  { tono: "fuera", texto: "Ronda enviada en Mailchimp fuera de la app" },
];

type Props = {
  /** La lectura de los envíos; `null` si el estudio no tiene campañas de correo. */
  lectura: LecturaDelPlan | null;
  /** Los cortes de supervisión, una fila por campaña telefónica. */
  cortes: readonly FilaDelPublico[];
  hoy: string;
  /** Los públicos con campaña de correo, que la lista ya conoce: reservan su fila mientras se lee. */
  publicos: readonly string[];
  /** El enlace a una campaña por su id; `null` si ya no está en la lista. */
  hrefDeId: (id: string) => string | null;
  /** Las vistas del estudio que salen del calendario (envíos, canales, seguimiento). */
  acciones?: ReactNode;
};

const conteoDeEnvios = (n: number) => `${formatoConteo(n)} ${n === 1 ? "envío" : "envíos"}`;

export function PlanDelEstudio({ lectura, cortes, hoy: hoyDelMotor, publicos, hrefDeId, acciones = null }: Props) {
  const navegar = useNavigate();
  const plan = lectura?.fase === "lista" ? lectura.plan : null;
  const espera = lectura !== null && !plan;
  const hoy = plan?.hoy || hoyDelMotor;
  const modelo = useMemo(() => (espera ? null : modeloDelPlan(plan, hoy, cortes)), [cortes, espera, hoy, plan]);
  const ir = (id: string) => { const href = hrefDeId(id); if (href) navegar(href); };

  if (modelo && !modelo.filas.length) return null;

  const sueltosSinPublico = plan ? plan.sinPublicoMailchimp.reduce((n, r) => n + r.campanas, 0) : 0;
  const hayTono = (t: TonoDeHito) => Boolean(modelo?.filas.some((f) => f.hitos.some((h) => h.tono === t)));
  const marcas = [
    plan?.publicos.length ? "I, invitación" : "",
    plan?.publicos.length ? "R1 y R2, recordatorios" : "",
    modelo?.resumen.fuera ? "1 y 2, rondas en Mailchimp" : "",
    cortes.length ? "Los cortes van en su fecha de cierre" : "",
  ].filter(Boolean);
  return (
    <Panel
      className="rec-plan"
      title={<><CalendarRange size={16} aria-hidden /> Calendario del estudio</>}
      actions={<span className="rec-plan-acciones">{acciones}</span>}
      data-qa-geometry-group="material-campo/plan-del-estudio"
      data-qa-geometry-contract="intrinsic"
    >
      {!modelo ? <ReservaDelPlan publicos={publicos} error={lectura?.fase === "error" ? lectura.causa : null} /> : (
        <>
          {plan?.publicos.length ? (
            <p className="rec-plan-resumen">
              {modelo.resumen.fuera && !modelo.resumen.salieron
                ? `Los envíos se armaron en Mailchimp fuera de la app: ${formatoConteo(modelo.resumen.fuera)} ${modelo.resumen.fuera === 1 ? "ronda" : "rondas"} entre todos los públicos, según la última lectura.`
                : modelo.resumen.total ? `${formatoConteo(modelo.resumen.salieron)} de ${formatoConteo(modelo.resumen.total)} ${modelo.resumen.total === 1 ? "envío del plan salió" : "envíos del plan salieron"}.` : "Las campañas del estudio no tienen envíos de correo."}
              {modelo.resumen.siguiente ? ` Lo siguiente: ${modelo.resumen.siguiente.rotulo} a ${modelo.resumen.siguiente.publico}, ${fechaDia(modelo.resumen.siguiente.dia)}.` : ""}
              {modelo.resumen.fuera && modelo.resumen.salieron ? ` Además, ${formatoConteo(modelo.resumen.fuera)} ${modelo.resumen.fuera === 1 ? "ronda enviada" : "rondas enviadas"} en Mailchimp fuera de la app.` : ""}
              {modelo.resumen.pasados && !plan.lecturaMailchimpAt ? " Lo enviado se confirma al actualizar Monitoreo." : ""}
            </p>
          ) : null}

          {modelo.rango ? (
            <div className="rec-plan-linea" role="group" aria-label="Línea de tiempo del plan">
              <div className="rec-plan-eje" aria-hidden>
                <span className="rec-plan-eje-vacio" />
                <div className="rec-plan-pista">
                  {lunesDelRango(modelo.rango).map((d) => (
                    <span key={d} className="rec-plan-semana" style={{ left: `${posicionEn(modelo.rango!, d) - 50 / modelo.rango!.dias}%` }}><Fecha valor={d}>{fechaCorta(d)}</Fecha></span>
                  ))}
                </div>
              </div>
              {modelo.filas.map((f) => (
                <div key={f.publico} className="rec-plan-fila">
                  <span className="rec-plan-publico" title={f.publico}>{f.publico}</span>
                  <div className="rec-plan-pista">
                    {lunesDelRango(modelo.rango!).map((d) => (
                      <span key={d} className="rec-plan-guia" style={{ left: `${posicionEn(modelo.rango!, d) - 50 / modelo.rango!.dias}%` }} aria-hidden />
                    ))}
                    {hoy >= modelo.rango!.desde && hoy <= modelo.rango!.hasta ? (
                      <span className="rec-plan-hoy" style={{ left: `${posicionEn(modelo.rango!, hoy)}%` }} aria-hidden />
                    ) : null}
                    {f.hitos.map((h, i) => {
                      // Los hitos de un mismo día se reparten a los lados de su fecha para no taparse.
                      const delDia = f.hitos.filter((o) => o.dia === h.dia);
                      const mismoDia = delDia.indexOf(h) - (delDia.length - 1) / 2;
                      return (
                        <button
                          key={h.clave}
                          type="button"
                          className={`rec-plan-hito is-${h.tono}`}
                          style={{ left: `${posicionEn(modelo.rango!, h.dia)}%`, ["--rec-plan-desfase" as string]: String(mismoDia) }}
                          title={`${fechaDia(h.dia)}: ${h.rotulo}`}
                          aria-label={`${fechaDia(h.dia)}: ${h.rotulo}`}
                          onClick={() => ir(h.campanaId)}
                        >
                          {h.marca}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {hoy >= modelo.rango.desde && hoy <= modelo.rango.hasta ? (
                <div className="rec-plan-pie" aria-hidden>
                  <span className="rec-plan-eje-vacio" />
                  <div className="rec-plan-pista"><span className="rec-plan-hoy-rotulo" style={{ left: `${posicionEn(modelo.rango, hoy)}%` }}>Hoy</span></div>
                </div>
              ) : null}
            </div>
          ) : null}

          <ul className="rec-plan-leyenda" aria-label="Leyenda">
            {LEYENDA.filter((l) => hayTono(l.tono)).map((l) => (
              <li key={l.tono}><span className={`rec-plan-muestra is-${l.tono}`} aria-hidden /> {(cortes.length ? (plan?.publicos.length ? l.conCortes : l.soloCortes) : null) ?? l.texto}</li>
            ))}
            {modelo.rango ? marcas.map((m) => <li key={m} className="rec-plan-leyenda-marcas">{m}</li>) : null}
          </ul>
          {plan ? (
            <>
              {plan.anterioresAlInicio ? (
                <p className="rec-plan-nota">
                  {formatoConteo(plan.anterioresAlInicio)} {plan.anterioresAlInicio === 1 ? "envío" : "envíos"} de la audiencia de Mailchimp {plan.anterioresAlInicio === 1 ? "anterior" : "anteriores"} al {fechaDia(plan.inicio)} (la primera fecha prevista del plan) {plan.anterioresAlInicio === 1 ? "no se cuenta" : "no se cuentan"}: la audiencia puede ser compartida con otros estudios.
                </p>
              ) : null}
              {plan.lecturaMailchimpAt && !plan.inicio ? (
                <p className="rec-plan-nota">
                  El plan no tiene fechas previstas: se cuentan todos los envíos de Mailchimp con la etiqueta de cada público, aunque la audiencia sea compartida con otros estudios.
                </p>
              ) : null}
              {plan.sinPublicoMailchimp.length ? (
                <p className="rec-plan-nota">
                  {conteoDeEnvios(sueltosSinPublico)} de Mailchimp desde el {fechaDia(plan.sinPublicoMailchimp[0].dia)} {sueltosSinPublico === 1 ? "lleva una etiqueta que no es de ninguna campaña del estudio y no se cuenta" : "llevan una etiqueta que no es de ninguna campaña del estudio y no se cuentan"}
                  {" "}({plan.sinPublicoMailchimp.flatMap((r) => r.titulos).slice(0, 4).map((t) => `"${t}"`).join(", ")}{plan.sinPublicoMailchimp.flatMap((r) => r.titulos).length > 4 ? " y otros" : ""}).
                </p>
              ) : null}
              {plan.deOtroEstudio ? (
                <p className="rec-plan-nota">
                  {conteoDeEnvios(plan.deOtroEstudio)} de la audiencia de Mailchimp {plan.deOtroEstudio === 1 ? "fue" : "fueron"} a personas que no están en el universo del estudio y no se {plan.deOtroEstudio === 1 ? "cuenta" : "cuentan"}, aunque su etiqueta tenga el nombre de un público de este estudio: la audiencia está compartida con otro estudio.
                </p>
              ) : null}
              <p className="rec-plan-nota">
                {plan.lecturaMailchimpAt ? `Mailchimp leído el ${fechaConHora(plan.lecturaMailchimpAt)}.` : "Sin lectura de Mailchimp: lo enviado se ve al actualizar Monitoreo."}
              </p>
            </>
          ) : null}
        </>
      )}
    </Panel>
  );
}

const MARCAS_DE_LA_RESERVA = [12, 30, 48];

/** El lugar del calendario mientras se lee: las mismas filas, con la misma altura, que tendrá la línea. */
function ReservaDelPlan({ publicos, error }: { publicos: readonly string[]; error: string | null }) {
  return (
    <div className="rec-plan-reserva" aria-hidden={error ? undefined : true}>
      <p className={`rec-plan-resumen${error ? " is-error" : ""}`} role={error ? "alert" : undefined}>{error ?? "\u00a0"}</p>
      <div className="rec-plan-linea">
        <div className="rec-plan-eje" />
        {publicos.map((p) => (
          <div key={p} className="rec-plan-fila">
            <span className="rec-plan-publico" title={p}>{p}</span>
            <div className="rec-plan-pista">
              {error ? null : MARCAS_DE_LA_RESERVA.map((x) => <span key={x} className="rec-plan-hueco" style={{ left: `${x}%` }} />)}
            </div>
          </div>
        ))}
        <div className="rec-plan-pie" />
      </div>
      <div className="rec-plan-reserva-leyenda" />
    </div>
  );
}
