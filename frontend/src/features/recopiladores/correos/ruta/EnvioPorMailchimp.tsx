// Correo › Entrega › Envío por Mailchimp: el recorrido de una campaña de Mailchimp en un solo lugar, para que un
// analista lo haga sin salir de la app. A la izquierda los pasos con su estado (hecho, falta, aviso, espera); a la
// derecha el paso abierto, con su acción. Las tareas de otras pestañas (importar la lista, el grupo de control,
// la revisión del correo) se resumen aquí y se abren con un botón.
//
// La app no envía (ADR 0110 §2, ratificado por Gonzalo el 2026-12-09): crea el borrador de cada envío y lee de
// Mailchimp si quedó programado o enviado; el envío se pulsa en Mailchimp.
//
// Contrato de Superficie:
// - C1: `material-campo/correo/entrega/mailchimp` (intrinsic): pasos y paso abierto.
// - C3: sin estado (error de lectura) la pestaña dice la causa con Reintentar; una campaña de SurveyMonkey dice
//   que no usa Mailchimp y por dónde sale.
// - C4: el paso abierto se elige en la lista. No va en la dirección: en la campaña de correo el `foco` es el bloque
//   del editor, que sigue montado y lo reescribe (useCampanaDelFoco). Sin elección se abre el primero que falta.

import { useCallback, useEffect, useRef, useState } from "react";

import { apiEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import type { MailPlatform } from "../../../../api/materialMail";
import { mensajeDeError } from "../../../../components/errorPresentation";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { LoadingBlock } from "../../../../components/States";
import { AlertTriangle, CheckCircle2, ChevronDown, Circle, Clock, Mail, RotateCw } from "../../../../vendor/lucide-react";
import { NOMBRE_DE_PLATAFORMA } from "../dialectos";
import { avance, campanaEnviada, pasoAbierto, pasosDeLaRuta, type EstadoDePaso, type IdDePaso, type Paso } from "./modeloRuta";
import { PasoAudiencia } from "./PasoAudiencia";
import { PasoCarga } from "./PasoCarga";
import { PasoConexion } from "./PasoConexion";
import { PasoContactos } from "./PasoContactos";
import { PasoEncuesta } from "./PasoEncuesta";
import { PasoEnvios } from "./PasoEnvios";
import { PasoRemitente } from "./PasoRemitente";
import { PasoRespuestas } from "./PasoRespuestas";
import { PasoRevision } from "./PasoRevision";
import type { IrA } from "./tipos";
import { useConsumirLlegada } from "../llegada";
import "./ruta.css";

type Props = {
  /** Id del correo (`campaign_id`). */
  campaignId: string;
  plataforma: MailPlatform | null;
  irA: IrA;
  onListo?: (listo: boolean) => void;
};

const ICONO: Readonly<Record<EstadoDePaso, typeof CheckCircle2>> = {
  hecho: CheckCircle2,
  falta: Circle,
  aviso: AlertTriangle,
  espera: Clock,
};

const ROTULO_ESTADO: Readonly<Record<EstadoDePaso, string>> = {
  hecho: "Hecho",
  falta: "Falta",
  aviso: "Pendiente",
  espera: "Espera",
};

/** Los pasos por dónde se resuelven (ADR 0161). Todo paso de `pasosDeLaRuta` cae en un grupo. */
export const GRUPOS_DE_PASOS: readonly { id: string; titulo: string; nota: string; ids: readonly IdDePaso[] }[] = [
  { id: "cuenta", titulo: "Cuenta de Mailchimp del estudio", nota: "Vale para todas las campañas de correo", ids: ["conexion", "audiencia", "remitente"] },
  { id: "antes", titulo: "Comprobación de Preparación y Revisión", nota: "Se resuelve en su etapa; aquí se comprueba", ids: ["contactos", "encuesta", "revision"] },
  { id: "salida", titulo: "Salida de esta campaña", nota: "Carga, borradores y quién respondió antes de cada recordatorio", ids: ["carga", "envios", "respuestas"] },
];

export function EnvioPorMailchimp({ campaignId, plataforma, irA, onListo }: Props) {
  const [estado, setEstado] = useState<EstadoDeLaRuta | null>(null);
  const [error, setError] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [foco, setFoco] = useState<IdDePaso | null>(null);
  const vigente = useRef<AbortController | null>(null);
  // Un enlace de otra pestaña (Seguimiento > Quién respondió: "Cambiar en Salida a campo") puede pedir un paso concreto.
  useConsumirLlegada("pasoDeLaRuta", true, setFoco);

  const leer = useCallback(async () => {
    vigente.current?.abort();
    const control = new AbortController();
    vigente.current = control;
    setLeyendo(true);
    try {
      const e = await apiEstadoDeLaRuta(campaignId, control.signal);
      if (!control.signal.aborted) { setEstado(e); setError(""); }
    } catch (e) {
      if (!control.signal.aborted) setError(mensajeDeError(e, "No se pudo leer la campaña."));
    } finally {
      if (!control.signal.aborted) setLeyendo(false);
    }
  }, [campaignId]);

  useEffect(() => {
    if (plataforma && plataforma !== "mailchimp") return;
    void leer();
    return () => vigente.current?.abort();
  }, [leer, plataforma]);

  const leido = Boolean(estado) || Boolean(error) || (plataforma != null && plataforma !== "mailchimp");
  useEffect(() => { onListo?.(leido); }, [leido, onListo]);

  if (plataforma && plataforma !== "mailchimp") {
    return (
      <section className="rec-ruta-vacio" aria-label="Envío por Mailchimp" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Mail size={18} />}
          titulo="Esta campaña no sale por Mailchimp"
          descripcion={`Sale por ${NOMBRE_DE_PLATAFORMA[plataforma]}: el correo se pega en su recopilador desde Exportar, en el editor.`}
        />
      </section>
    );
  }
  if (!estado) {
    if (!error) return <LoadingBlock label="Leyendo la campaña y Mailchimp" />;
    return (
      <section className="rec-ruta-vacio" aria-label="Envío por Mailchimp" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Mail size={18} />}
          titulo="No se pudo leer la campaña"
          descripcion={error}
          accion={<PulsoButton variant="secondary" size="sm" onClick={() => void leer()}>Reintentar</PulsoButton>}
        />
      </section>
    );
  }

  const pasos = pasosDeLaRuta(estado);
  const enviada = campanaEnviada(estado);
  const abierto = pasoAbierto(pasos, foco, enviada);
  const paso = pasos.find((p) => p.id === abierto) as Paso;
  const { hechos, total } = avance(pasos);
  const indice = pasos.findIndex((p) => p.id === abierto);
  const siguiente = pasos.slice(indice + 1).find((p) => p.estado !== "hecho" && p.estado !== "espera") ?? null;
  const cambio = () => void leer();

  return (
    <div className="rec-ruta" data-qa-geometry-group="material-campo/correo/entrega/mailchimp" data-qa-geometry-contract="intrinsic">
      <nav className="rec-ruta-pasos" aria-label="Pasos del envío por Mailchimp">
        <div className="rec-ruta-avance">
          <span>{enviada ? `Campaña enviada: ${fraccion(estado.envios.length, estado.envios.length)} envíos` : `${fraccion(hechos, total)} pasos hechos`}</span>
          <span className="rec-ruta-barra" role="progressbar" aria-label="Pasos hechos" aria-valuemin={0} aria-valuemax={total} aria-valuenow={enviada ? total : hechos}>
            <span className="rec-ruta-barra-relleno" style={{ transform: `scaleX(${enviada ? 1 : hechos / total})` }} />
          </span>
        </div>
        {/* ADR 0161: los pasos se agrupan por dónde se resuelven. La cuenta es del estudio y vale para todas las
            campañas; contactos, enlaces y revisión se hacen en Preparación y Revisión y aquí solo se comprueban. */}
        {GRUPOS_DE_PASOS.map((g) => {
          const delGrupo = pasos.filter((p) => g.ids.includes(p.id));
          if (!delGrupo.length) return null;
          const listos = delGrupo.every((p) => p.estado === "hecho");
          const conElAbierto = delGrupo.some((p) => p.id === abierto);
          // Un grupo terminado se contrae a su título: la lista queda en lo que falta. "Salida" nunca se contrae.
          return (
            <details key={`${g.id}/${listos}`} className="rec-ruta-grupo" open={!listos || conElAbierto || g.id === "salida"}>
              <summary className="rec-ruta-grupo-titulo">
                <span>{g.titulo}<small>{listos ? `${fraccion(delGrupo.length, delGrupo.length)} pasos hechos` : g.nota}</small></span>
                <ChevronDown size={16} aria-hidden />
              </summary>
              <ol>
                {delGrupo.map((p) => {
                  const i = pasos.indexOf(p);
                  const Icono = ICONO[p.estado];
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={`rec-ruta-paso is-${p.estado}${p.id === abierto ? " is-abierto" : ""}`}
                        aria-current={p.id === abierto ? "step" : undefined}
                        onClick={() => setFoco(p.id)}
                      >
                        <span className="rec-ruta-paso-icono" aria-hidden><Icono size={16} /></span>
                        <span className="rec-ruta-paso-texto">
                          <span className="rec-ruta-paso-titulo">{i + 1}. {p.titulo}</span>
                          <span className="rec-ruta-paso-resumen">{p.resumen}</span>
                        </span>
                        <span className="rec-ruta-sr">{ROTULO_ESTADO[p.estado]}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
      </nav>

      <section className="rec-ruta-detalle" aria-labelledby="rec-ruta-detalle-titulo">
        <header className="rec-ruta-detalle-cabeza">
          <span className="rec-ruta-detalle-num">Paso {indice + 1} de {total}</span>
          <h3 id="rec-ruta-detalle-titulo" className="rec-ruta-detalle-titulo">{paso.titulo}</h3>
          <span className={`rec-ruta-chip is-${paso.estado}`}>{ROTULO_ESTADO[paso.estado]}</span>
          <PulsoButton variant="ghost" size="sm" className="rec-ruta-releer" disabled={leyendo} onClick={cambio} title="Volver a leer la campaña y Mailchimp">
            <RotateCw size={14} className={leyendo ? "pulso-spin" : undefined} aria-hidden /> Actualizar
          </PulsoButton>
        </header>
        <p className={`rec-ruta-detalle-resumen is-${paso.estado}`}>{paso.resumen}</p>
        <div className="rec-ruta-detalle-cuerpo">
          <Detalle id={abierto} estado={estado} irA={irA} onCambio={cambio} />
        </div>
        {siguiente && paso.estado === "hecho" ? (
          <footer className="rec-ruta-detalle-pie">
            <PulsoButton variant="secondary" size="sm" onClick={() => setFoco(siguiente.id)}>
              Siguiente: {siguiente.titulo}
            </PulsoButton>
          </footer>
        ) : null}
      </section>
    </div>
  );
}

const fraccion = (n: number, de: number) => `${formatoConteo(n)} de ${formatoConteo(de)}`;

function Detalle({ id, estado, irA, onCambio }: { id: IdDePaso; estado: EstadoDeLaRuta; irA: IrA; onCambio: () => void }) {
  switch (id) {
    case "conexion": return <PasoConexion estado={estado} onCambio={onCambio} />;
    case "audiencia": return <PasoAudiencia estado={estado} onCambio={onCambio} />;
    case "remitente": return <PasoRemitente estado={estado} onCambio={onCambio} />;
    case "contactos": return <PasoContactos estado={estado} irA={irA} />;
    case "encuesta": return <PasoEncuesta estado={estado} irA={irA} onCambio={onCambio} />;
    case "revision": return <PasoRevision estado={estado} irA={irA} />;
    case "carga": return <PasoCarga estado={estado} irA={irA} onCambio={onCambio} />;
    case "envios": return <PasoEnvios estado={estado} onCambio={onCambio} />;
    case "respuestas": return <PasoRespuestas estado={estado} onCambio={onCambio} />;
  }
}
