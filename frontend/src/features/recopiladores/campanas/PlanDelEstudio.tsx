// Plan del estudio: todas las campañas del estudio por público, en una línea de tiempo común (Gonzalo 10-12: "no
// siento que tan bien integradas estén todas las campañas entre sí, ni una vista panorámica").
//
// Una fila por público: sus envíos de correo ubicados por fecha (lo que Mailchimp ya envió según la última lectura
// de Monitoreo, lo listo, lo previsto y lo que pasó de fecha sin envío registrado), los envíos que Mailchimp hizo
// fuera del plan y las campañas de los otros canales. Debajo, la tabla de cada público: cuánto salió, el último
// envío y lo que sigue. Lectura `GET campaigns/conjunto` (collection_campaigns_conjunto.R).
//
// Contrato de Superficie: C1 `material-campo/plan-del-estudio` (intrinsic); C2 la línea tiene el ancho del panel
// y cada fila su alto fijo; C3 lectura y error dentro del panel; C5 sin fechas, la línea no se pinta y la tabla lo
// dice por público.

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiPlanDelEstudio, type PlanDelEstudio as Plan } from "../../../api/materialPlanDelEstudio";
import type { TipoDeCampana } from "../../../api/materialCampanas";
import { Panel } from "../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { fechaConHora, fechaCorta, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { CalendarRange, ClipboardCheck, Mail, MapPin, Phone, School } from "../../../vendor/lucide-react";
import { ROTULO_DEL_TIPO } from "./modeloRegistro";
import { lunesDelRango, modeloDelPlan, posicionEn, type FilaDelPublico, type TonoDeHito } from "./modeloPlanDelEstudio";
import "./planDelEstudio.css";

const ICONO: Record<TipoDeCampana, typeof Mail> = { correo: Mail, telefonica: Phone, aulas: School, territorial: MapPin, supervision: ClipboardCheck };

const LEYENDA: { tono: TonoDeHito; texto: string }[] = [
  { tono: "enviado", texto: "Enviado" },
  { tono: "listo", texto: "Listo en Mailchimp o exportado" },
  { tono: "previsto", texto: "Previsto" },
  { tono: "pasado", texto: "Fecha pasada sin envío registrado" },
  { tono: "fuera", texto: "Enviado fuera del plan" },
];

type Props = {
  /** Cambia cuando cambia el registro o el estado de las campañas: vuelve a leer. */
  revision: string;
  /** El enlace a una campaña por su id; `null` si ya no está en la lista. */
  hrefDeId: (id: string) => string | null;
};

type Lectura = { fase: "leyendo" } | { fase: "lista"; plan: Plan } | { fase: "error"; causa: string };

export function PlanDelEstudio({ revision, hrefDeId }: Props) {
  const navegar = useNavigate();
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });

  useEffect(() => {
    const ctl = new AbortController();
    apiPlanDelEstudio(ctl.signal)
      .then((plan) => setLectura({ fase: "lista", plan }))
      .catch((e: unknown) => { if (!ctl.signal.aborted) setLectura({ fase: "error", causa: e instanceof Error ? e.message : "No se pudo leer el plan del estudio." }); });
    return () => ctl.abort();
  }, [revision]);

  const modelo = useMemo(() => (lectura.fase === "lista" ? modeloDelPlan(lectura.plan) : null), [lectura]);
  const ir = (id: string) => { const href = hrefDeId(id); if (href) navegar(href); };

  const publicoDe = (nombre: string) => (lectura.fase === "lista" ? lectura.plan.publicos.find((x) => x.publico === nombre) : undefined);
  const columnas: PulsoTableColumna<FilaDelPublico>[] = [
    { id: "publico", encabezado: "Público", ancho: 150, celda: (f) => <b>{f.publico}</b>, valor: (f) => f.publico },
    {
      id: "campanas", encabezado: "Campañas", ancho: 320, celda: (f) => {
        const p = publicoDe(f.publico);
        if (!p) return null;
        const correos = Array.from(new Map(p.envios.map((e) => [e.campanaId, e.campana])).entries());
        return (
          <span className="rec-plan-canales">
            {correos.map(([id, nombre]) => (
              <button key={id} type="button" className="rec-plan-canal" onClick={() => ir(id)}><Mail size={12} aria-hidden /> {nombre || ROTULO_DEL_TIPO.correo}</button>
            ))}
            {p.otras.map((o) => {
              const Icono = ICONO[o.tipo];
              return (
                <button key={o.id} type="button" className="rec-plan-canal" onClick={() => ir(o.id)}>
                  <Icono size={12} aria-hidden /> {o.name || ROTULO_DEL_TIPO[o.tipo]}{o.ronda ? ` (ronda ${o.ronda})` : ""}
                </button>
              );
            })}
          </span>
        );
      },
    },
    {
      id: "salieron", encabezado: "Salieron", ancho: 130, tipo: "cifra",
      celda: (f) => (f.total ? `${formatoConteo(f.salieron)} de ${formatoConteo(f.total)}${f.sinFecha ? `, ${formatoConteo(f.sinFecha)} sin fecha` : ""}` : "Sin correo"),
    },
    {
      id: "ultimo", encabezado: "Último enviado", ancho: 260,
      celda: (f) => (f.ultimo ? `${f.ultimo.rotulo}, ${fechaDia(f.ultimo.dia)}` : <span className="rec-plan-vacio">Nada todavía</span>),
    },
    {
      id: "siguiente", encabezado: "Lo siguiente", ancho: 260,
      celda: (f) => (f.siguiente ? `${f.siguiente.rotulo}, ${fechaDia(f.siguiente.dia)}` : <span className="rec-plan-vacio">{f.total ? "Sin envíos por delante" : "Sin envíos"}</span>),
    },
  ];

  if (lectura.fase === "lista" && !lectura.plan.publicos.length) return null;

  const plan = lectura.fase === "lista" ? lectura.plan : null;
  const hoy = plan?.hoy ?? "";
  return (
    <Panel
      className="rec-plan"
      title={<><CalendarRange size={16} aria-hidden /> Plan del estudio</>}
      actions={plan ? (
        <span className="rec-plan-lectura">
          {plan.lecturaMailchimpAt ? `Mailchimp leído el ${fechaConHora(plan.lecturaMailchimpAt)}` : "Sin lectura de Mailchimp: lo enviado se ve al actualizar Monitoreo"}
        </span>
      ) : null}
      data-qa-geometry-group="material-campo/plan-del-estudio"
      data-qa-geometry-contract="intrinsic"
    >
      {lectura.fase === "leyendo" ? <p className="rec-plan-nota" role="status">Leyendo las campañas del estudio</p> : null}
      {lectura.fase === "error" ? <p className="rec-plan-nota is-error" role="alert">{lectura.causa}</p> : null}
      {modelo && plan ? (
        <>
          <p className="rec-plan-resumen">
            {modelo.resumen.total ? `${formatoConteo(modelo.resumen.salieron)} de ${formatoConteo(modelo.resumen.total)} ${modelo.resumen.total === 1 ? "envío del plan salió" : "envíos del plan salieron"}.` : "Las campañas del estudio no tienen envíos de correo."}
            {modelo.resumen.siguiente ? ` Lo siguiente: ${modelo.resumen.siguiente.rotulo} a ${modelo.resumen.siguiente.publico}, ${fechaDia(modelo.resumen.siguiente.dia)}.` : ""}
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
                      // Dos hitos el mismo día se separan en vertical para no taparse.
                      const mismoDia = f.hitos.slice(0, i).filter((o) => o.dia === h.dia).length;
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
            {LEYENDA.filter((l) => l.tono !== "fuera" || modelo.resumen.fuera).map((l) => (
              <li key={l.tono}><span className={`rec-plan-muestra is-${l.tono}`} aria-hidden /> {l.texto}</li>
            ))}
            <li className="rec-plan-leyenda-marcas">I: invitación; R1, R2: recordatorios</li>
          </ul>

          <PulsoTable<FilaDelPublico>
            columnas={columnas}
            filas={modelo.filas}
            idDeFila={(f) => f.publico}
            ariaLabel="Plan por público"
            densidad="comoda"
          />
          {plan.sinPublicoMailchimp.length ? (
            <p className="rec-plan-nota">
              {plan.sinPublicoMailchimp.length === 1 ? "1 envío de Mailchimp" : `${formatoConteo(plan.sinPublicoMailchimp.length)} envíos de Mailchimp`} con una etiqueta que no es de ninguna campaña del estudio: {plan.sinPublicoMailchimp.map((e) => `"${e.titulo}"`).join(", ")}.
            </p>
          ) : null}
        </>
      ) : null}
    </Panel>
  );
}
