// Plan del estudio: todas las campañas del estudio por público, en una línea de tiempo común (Gonzalo 10-12: "no
// siento que tan bien integradas estén todas las campañas entre sí, ni una vista panorámica").
//
// Una fila por público: sus envíos de correo ubicados por fecha (lo que Mailchimp ya envió según la última lectura
// de Monitoreo, lo listo, lo previsto y lo que pasó de fecha sin envío registrado), los envíos que Mailchimp hizo
// fuera del plan y las campañas de los otros canales. Debajo, la tabla de cada público: cuánto salió, el último
// envío y lo que sigue. Lectura `GET campaigns/conjunto` (collection_campaigns_conjunto.R).
//
// Contrato de Superficie: C1 `material-campo/plan-del-estudio` (intrinsic); C2 la línea tiene el ancho del panel
// y cada fila su alto fijo; C3 mientras se lee, el panel ya tiene una fila por público en la línea y en la tabla, así
// que las campañas de abajo no se mueven, y el error va en ese mismo espacio; C5 sin fechas, la línea no se pinta y la
// tabla lo dice por público. Los sobres y el rendimiento de cada envío se abren en su propio diálogo.

import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { apiPlanDelEstudio, type PlanDelEstudio as Plan } from "../../../api/materialPlanDelEstudio";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Panel } from "../../../components/Panel";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { CambiarFechaDeEnvio, type EnvioConFecha } from "./CambiarFechaDeEnvio";
import { EfectividadPorEnvio } from "./EfectividadPorEnvio";
import { efectividadDelPlan } from "./modeloEfectividad";
import { fechaConHora, fechaCorta, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { Activity, CalendarRange, Mail } from "../../../vendor/lucide-react";
import { DialogoConciliarMailchimp } from "./DialogoConciliarMailchimp";
import { EnviosPorCampana } from "./EnviosPorCampana";
import { hayPorConciliar } from "./modeloConciliacion";
import { PANEL_CONCILIAR_MAILCHIMP, PANEL_ENVIOS_POR_CAMPANA, PANEL_RENDIMIENTO_POR_ENVIO } from "./panelesCampanas";
import { lunesDelRango, modeloDelPlan, posicionEn, type FilaDelPublico, type TonoDeHito } from "./modeloPlanDelEstudio";
import "./planDelEstudio.css";

const LEYENDA: { tono: TonoDeHito; texto: string }[] = [
  { tono: "enviado", texto: "Enviado" },
  { tono: "listo", texto: "Listo en Mailchimp o exportado" },
  { tono: "previsto", texto: "Previsto" },
  { tono: "pasado", texto: "Fecha pasada sin envío registrado" },
  { tono: "sin_conciliar", texto: "Fecha pasada, sin conciliar con lo enviado fuera de la app" },
  { tono: "fuera", texto: "Ronda enviada en Mailchimp fuera de la app" },
];

type Props = {
  /** Cambia cuando cambia el registro o el estado de las campañas: vuelve a leer. */
  revision: string;
  /** Los públicos con campaña, que la lista ya conoce: reservan su fila mientras se lee el plan. */
  publicos: readonly string[];
  /** El enlace a una campaña por su id; `null` si ya no está en la lista. */
  hrefDeId: (id: string) => string | null;
};

const conteoDeEnvios = (n: number) => `${formatoConteo(n)} ${n === 1 ? "envío" : "envíos"}`;

type Lectura = { fase: "leyendo" } | { fase: "lista"; plan: Plan } | { fase: "error"; causa: string };

export function PlanDelEstudio({ revision, publicos, hrefDeId }: Props) {
  const navegar = useNavigate();
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  // El diálogo de conciliación es un panel direccionable: `?panel=conciliar-mailchimp&foco=<público>`.
  const location = useLocation();
  const panelConciliar = usePanelDireccionable(PANEL_CONCILIAR_MAILCHIMP);
  const panelEnvios = usePanelDireccionable(PANEL_ENVIOS_POR_CAMPANA);
  const panelRendimiento = usePanelDireccionable(PANEL_RENDIMIENTO_POR_ENVIO);
  const [conFecha, setConFecha] = useState<EnvioConFecha | null>(null);
  // Tras cambiar una fecha se vuelve a leer sin vaciar lo que ya está en pantalla.
  const [relectura, setRelectura] = useState(0);
  const conciliando = panelConciliar.abierto ? new URLSearchParams(location.search).get("foco") : null;
  const setConciliando = (publico: string | null) => {
    const params = new URLSearchParams(location.search);
    if (publico) { params.set("panel", PANEL_CONCILIAR_MAILCHIMP.id); params.set("foco", publico); }
    else { params.delete("panel"); params.delete("foco"); }
    const search = params.toString();
    navegar({ pathname: location.pathname, search: search ? `?${search}` : "" }, { replace: true });
  };

  useEffect(() => {
    const ctl = new AbortController();
    apiPlanDelEstudio(ctl.signal)
      .then((plan) => setLectura({ fase: "lista", plan }))
      .catch((e: unknown) => { if (!ctl.signal.aborted) setLectura({ fase: "error", causa: mensajeDeError(e, "No se pudo leer el plan del estudio.") }); });
    return () => ctl.abort();
  }, [revision, relectura]);

  const modelo = useMemo(() => (lectura.fase === "lista" ? modeloDelPlan(lectura.plan) : null), [lectura]);
  const ir = (id: string) => { const href = hrefDeId(id); if (href) navegar(href); };

  const publicoDe = (nombre: string) => (lectura.fase === "lista" ? lectura.plan.publicos.find((x) => x.publico === nombre) : undefined);
  const columnas: PulsoTableColumna<FilaDelPublico>[] = [
    { id: "publico", encabezado: "Público", ancho: 150, celda: (f) => <b title={f.publico}>{f.publico}</b>, valor: (f) => f.publico },
    {
      id: "salieron", encabezado: "Salieron", ancho: 220,
      celda: (f) => {
        if (f.planSinConciliar) {
          return `${formatoConteo(f.rondas)} ${f.rondas === 1 ? "ronda" : "rondas"} en Mailchimp`;
        }
        const partes = [
          f.total ? `${formatoConteo(f.salieron)} de ${formatoConteo(f.total)} del plan` : "",
          f.rondas ? `${formatoConteo(f.rondas)} ${f.rondas === 1 ? "ronda" : "rondas"} en Mailchimp` : "",
        ].filter(Boolean);
        return partes.length ? partes.join(", ") : "Sin correo";
      },
    },
    {
      id: "ultimo", encabezado: "Último enviado", ancho: 260,
      celda: (f) => (f.ultimo ? `${f.ultimo.rotulo}, ${fechaDia(f.ultimo.dia)}` : <span className="rec-plan-vacio">Nada todavía</span>),
    },
    {
      id: "resolver", encabezado: "Por resolver", ancho: 420,
      celda: (f) => {
        const p = f.porResolver;
        if (!p) return <span className="rec-plan-vacio">{f.planSinConciliar ? "Plan sin conciliar con Mailchimp" : f.total ? "Nada pendiente" : "Sin envíos de correo"}</span>;
        const { cambiar } = p;
        return (
          <span className="rec-plan-resolver">
            <span className={cambiar ? "is-pasado" : undefined} title={p.texto}>{p.texto}</span>
            {cambiar ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => setConFecha({ ...cambiar, nombre: p.nombre, publico: f.publico, fecha: p.dia })}>Cambiar fecha</PulsoButton>
            ) : null}
          </span>
        );
      },
    },
    {
      // Red de seguridad para envíos armados directamente en Mailchimp (collection_campaigns_conciliar.R).
      id: "conciliar", encabezado: "Mailchimp", ancho: 130, celda: (f) => {
        const p = publicoDe(f.publico);
        if (!p?.mailchimp?.length || !p.envios.length) return null;
        return hayPorConciliar(p)
          ? <PulsoButton variant="secondary" size="sm" onClick={() => setConciliando(p.publico)}>Conciliar</PulsoButton>
          : null;
      },
    },
  ];

  if (lectura.fase === "lista" && !lectura.plan.publicos.length) return null;

  const plan = lectura.fase === "lista" ? lectura.plan : null;
  const sueltosSinPublico = plan ? plan.sinPublicoMailchimp.reduce((n, r) => n + r.campanas, 0) : 0;
  const hayTono = (t: TonoDeHito) => Boolean(modelo?.filas.some((f) => f.hitos.some((h) => h.tono === t)));
  const hoy = plan?.hoy ?? "";
  const conEnvios = Boolean(plan?.publicos.some((p) => p.envios.length || p.fueraDelPlan.length));
  const conRendimiento = Boolean(plan && efectividadDelPlan(plan.publicos).length);
  return (
    <Panel
      className="rec-plan"
      title={<><CalendarRange size={16} aria-hidden /> Plan del estudio</>}
      actions={plan ? (
        <span className="rec-plan-acciones">
          <span className="rec-plan-lectura">
            {plan.lecturaMailchimpAt ? `Mailchimp leído el ${fechaConHora(plan.lecturaMailchimpAt)}` : "Sin lectura de Mailchimp: lo enviado se ve al actualizar Monitoreo"}
          </span>
          {conEnvios ? <PulsoButton variant="secondary" size="sm" onClick={() => panelEnvios.abrir()}><Mail size={14} aria-hidden /> Envíos por campaña</PulsoButton> : null}
          {conRendimiento ? <PulsoButton variant="secondary" size="sm" onClick={() => panelRendimiento.abrir()}><Activity size={14} aria-hidden /> Rendimiento por envío</PulsoButton> : null}
        </span>
      ) : <span className="rec-plan-acciones"><span className="rec-plan-lectura" role="status">{lectura.fase === "leyendo" ? "Leyendo los envíos" : ""}</span></span>}
      data-qa-geometry-group="material-campo/plan-del-estudio"
      data-qa-geometry-contract="intrinsic"
    >
      {!plan ? <ReservaDelPlan publicos={publicos} error={lectura.fase === "error" ? lectura.causa : null} /> : null}
      {modelo && plan ? (
        <>
          <p className="rec-plan-resumen">
            {modelo.resumen.fuera && !modelo.resumen.salieron
              ? `Los envíos se armaron en Mailchimp fuera de la app: ${formatoConteo(modelo.resumen.fuera)} ${modelo.resumen.fuera === 1 ? "ronda" : "rondas"} entre todos los públicos, según la última lectura.`
              : modelo.resumen.total ? `${formatoConteo(modelo.resumen.salieron)} de ${formatoConteo(modelo.resumen.total)} ${modelo.resumen.total === 1 ? "envío del plan salió" : "envíos del plan salieron"}.` : "Las campañas del estudio no tienen envíos de correo."}
            {modelo.resumen.siguiente ? ` Lo siguiente: ${modelo.resumen.siguiente.rotulo} a ${modelo.resumen.siguiente.publico}, ${fechaDia(modelo.resumen.siguiente.dia)}.` : ""}
            {modelo.resumen.fuera && modelo.resumen.salieron ? ` Además, ${formatoConteo(modelo.resumen.fuera)} ${modelo.resumen.fuera === 1 ? "ronda enviada" : "rondas enviadas"} en Mailchimp fuera de la app.` : ""}
            {modelo.resumen.pasados ? ` ${formatoConteo(modelo.resumen.pasados)} con fecha pasada ${plan.lecturaMailchimpAt ? "no figuran como enviados en la última lectura" : "sin confirmar"}.` : ""}
          </p>

          {modelo.rango ? (
            <div className="rec-plan-linea" role="group" aria-label="Línea de tiempo del plan">
              <div className="rec-plan-eje" aria-hidden>
                <span className="rec-plan-eje-vacio" />
                <div className="rec-plan-pista">
                  {lunesDelRango(modelo.rango).map((d) => (
                    <span key={d} className="rec-plan-semana" style={{ left: `${posicionEn(modelo.rango!, d) - 50 / modelo.rango!.dias}%` }}>{fechaCorta(d)}</span>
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
            {LEYENDA.filter((l) => (l.tono !== "fuera" || modelo.resumen.fuera) && (l.tono !== "sin_conciliar" || hayTono("sin_conciliar"))).map((l) => (
              <li key={l.tono}><span className={`rec-plan-muestra is-${l.tono}`} aria-hidden /> {l.texto}</li>
            ))}
            <li className="rec-plan-leyenda-marcas">I: invitación; R1, R2: recordatorios del plan{modelo.resumen.fuera ? "; 1, 2: rondas en Mailchimp" : ""}</li>
          </ul>

          <PulsoTable<FilaDelPublico>
            columnas={plan.publicos.some(hayPorConciliar) ? columnas : columnas.filter((c) => c.id !== "conciliar")}
            filas={modelo.filas}
            idDeFila={(f) => f.publico}
            ariaLabel="Plan por público"
            densidad="comoda"
          />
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
          <Dialog
            size="lg"
            open={panelEnvios.abierto && conEnvios}
            onOpenChange={(v) => { if (!v) panelEnvios.cerrar(); }}
            icon={<Mail size={16} aria-hidden />}
            title={PANEL_ENVIOS_POR_CAMPANA.label}
          >
            <div {...panelEnvios.props}><EnviosPorCampana plan={plan} ir={ir} /></div>
          </Dialog>
          <Dialog
            size="lg"
            open={panelRendimiento.abierto && conRendimiento}
            onOpenChange={(v) => { if (!v) panelRendimiento.cerrar(); }}
            icon={<Activity size={16} aria-hidden />}
            title={PANEL_RENDIMIENTO_POR_ENVIO.label}
          >
            <div {...panelRendimiento.props}><EfectividadPorEnvio publicos={plan.publicos} fuente={plan.efectividadFuente} /></div>
          </Dialog>
          <CambiarFechaDeEnvio
            envio={conFecha}
            hoy={hoy}
            onCerrar={() => setConFecha(null)}
            onGuardada={() => { setConFecha(null); setRelectura((n) => n + 1); }}
          />
          <DialogoConciliarMailchimp
            publico={conciliando ? publicoDe(conciliando) ?? null : null}
            onCerrar={() => setConciliando(null)}
            onGuardado={(nuevo) => { setLectura({ fase: "lista", plan: nuevo }); setConciliando(null); }}
          />
        </>
      ) : null}
    </Panel>
  );
}

const MARCAS_DE_LA_RESERVA = [12, 30, 48];

/** El lugar del plan mientras se lee: las mismas filas, con la misma altura, que tendrá la línea y la tabla. */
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
      <div className="rec-plan-reserva-tabla" style={{ ["--rec-plan-filas" as string]: String(publicos.length) }} />
    </div>
  );
}
