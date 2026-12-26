// SobreAbierto: el detalle del envío elegido en "Envíos por campaña". El sobre llega cerrado con el lacre de su ronda,
// abre la solapa y sube la carta con el asunto, el preheader y, si el correo tiene, su imagen de cabecera. Al lado,
// el estado, la fecha, el público y cuántos correos se entregaron. Con movimiento reducido llega ya abierto.
//
// El asunto sale del envío de la campaña (`GET mail-template?campaign_id=`): el del envío si lo tiene, si no el de
// la plantilla. Mientras se lee, la carta muestra el nombre del envío. Un envío fuera del plan muestra el título
// que tuvo en Mailchimp.

import { useEffect, useState, type CSSProperties } from "react";

import { Termino } from "../../../components/Termino";
import { apiMailTemplate } from "../../../api/materialMail";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ChevronLeft, ChevronRight } from "../../../vendor/lucide-react";
import { miniaturaDeLaPlantilla, type MiniaturaDeCorreo } from "./miniaturaDeCorreo";
import { ROTULO_DEL_TONO, marcaDelSobre, type SobreDeEnvio } from "./modeloEnviosPorCampana";

type Props = {
  sobre: SobreDeEnvio;
  onAbrirCampana: () => void;
  onAnterior: (() => void) | null;
  onSiguiente: (() => void) | null;
};

type Carta = { asunto: string; preheader: string; miniatura: MiniaturaDeCorreo | null };

const reducido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Cuenta de 0 a `fin` en 700 ms tras `espera`; con movimiento reducido devuelve `fin` de una vez. */
function useCuenta(fin: number | null, espera: number): number | null {
  const [valor, setValor] = useState<number | null>(() => (fin === null || reducido() ? fin : 0));
  useEffect(() => {
    if (fin === null || reducido()) { setValor(fin); return; }
    let cuadro = 0;
    const t0 = performance.now() + espera;
    const paso = (t: number) => {
      const u = Math.max(0, Math.min(1, (t - t0) / 700));
      setValor(Math.round(fin * (1 - Math.pow(1 - u, 4))));
      if (u < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [fin, espera]);
  return valor;
}

const AVISO: Partial<Record<SobreDeEnvio["tono"], string>> = {
  listo: "El borrador está en Mailchimp o exportado, pero no sale solo: hay que enviarlo o programarlo en Mailchimp para la fecha prevista.",
  previsto: "Falta crear el borrador en Mailchimp. Se arma desde la campaña, en Salida a campo.",
  pasado: "La fecha prevista pasó y no hay registro de que haya salido. Revisa la campaña en Mailchimp o cambia la fecha.",
  sin_conciliar: "Mailchimp registra un envío que no se pudo asociar a este. Revisa el registro de envíos de la campaña.",
  fuera: "Mailchimp lo envió después del último envío del plan de la campaña.",
};

export function SobreAbierto({ sobre: s, onAbrirCampana, onAnterior, onSiguiente }: Props) {
  const [cerrado, setCerrado] = useState(() => !reducido());
  const [carta, setCarta] = useState<Carta | null>(null);
  const alcance = useCuenta(s.entregados ?? s.enviados, 260);

  useEffect(() => {
    if (!cerrado) return;
    const t = window.setTimeout(() => setCerrado(false), 300);
    return () => window.clearTimeout(t);
  }, [cerrado]);

  useEffect(() => {
    let vivo = true;
    // Un envío fuera del plan no es de la plantilla: su carta lleva el título que tuvo en Mailchimp.
    if (!s.sendId) { setCarta({ asunto: s.titulos[0] ?? "", preheader: "", miniatura: null }); return; }
    // `campanaId` es el id del registro ("correo.x"); la plantilla se pide con el de la campaña de correo ("x").
    // Con el prefijo la API respondía 404 y la carta salía en blanco.
    apiMailTemplate(s.campanaId.replace(/^correo\./, ""))
      .then((p) => {
        if (!vivo) return;
        const envio = s.sendId ? p.sends.find((x) => x.send_id === s.sendId) : undefined;
        setCarta({
          asunto: envio?.subject?.trim() || p.template.subject,
          preheader: envio?.preheader?.trim() || p.template.preheader,
          miniatura: miniaturaDeLaPlantilla(p.template),
        });
      })
      .catch(() => { if (vivo) setCarta(null); });
    return () => { vivo = false; };
  }, [s.campanaId, s.sendId, s.titulos]);

  const marca = marcaDelSobre(s);
  const aviso = s.tono === "fuera" && !s.posterior
    ? "Mailchimp lo envió sin registro en la app y todavía no está emparejado con un envío del plan."
    : AVISO[s.tono];
  const cuando = s.dia ? `${fechaDia(s.dia)}${s.hora ? `, ${s.hora}` : ""}` : "Sin fecha";
  const titulo = carta?.asunto || s.nombre;
  const deQue = `${s.nombre}${s.tono === "fuera" ? ", fuera del plan" : ""}, campaña "${s.campana || s.publico}"`;

  return (
    <div className={`rec-carta${cerrado ? " is-cerrado" : ""}`}>
      <div className="rec-carta-escena" aria-hidden>
        <div className="rec-carta-sobre">
          <div className="rec-carta-fondo" />
          <div className="rec-carta-interior">
            <div className="rec-carta-hoja">
              {carta?.miniatura ? <img src={carta.miniatura.url} alt="" loading="lazy" /> : <div className="rec-carta-banda" />}
              <b>{titulo}</b>
              {carta?.preheader ? <span>{carta.preheader}</span> : null}
              <i /><i /><i />
            </div>
          </div>
          <svg className="rec-carta-bolsillo" viewBox="0 0 380 200" preserveAspectRatio="none">
            <path d="M0 8Q0 0 8 0L190 104L372 0Q380 0 380 8V190Q380 200 370 200H10Q0 200 0 190Z" />
            <path className="rec-carta-pliegue" d="M2 198L168 98M378 198L212 98" />
          </svg>
          <div className="rec-carta-solapa">
            <svg viewBox="0 0 380 114" preserveAspectRatio="none">
              <path d="M0 8Q0 0 8 0H372Q380 0 380 8L198 110Q190 115 182 110Z" />
            </svg>
            <span className="rec-carta-lacre">{marca}</span>
          </div>
        </div>
      </div>
      <div className="rec-carta-info">
        <span className={`rec-carta-estado is-${s.tono}`} style={{ "--i": 0 } as CSSProperties}>{ROTULO_DEL_TONO[s.tono]}</span>
        <h4 style={{ "--i": 1 } as CSSProperties} aria-live="polite">{titulo}</h4>
        <p style={{ "--i": 1 } as CSSProperties}>{deQue}</p>
        <dl style={{ "--i": 2 } as CSSProperties}>
          <dt><Termino>Público</Termino></dt><dd>{s.publico}</dd>
          {s.destinatarios ? <><dt>Destinatarios</dt><dd>{s.destinatarios}</dd></> : null}
          <dt>{s.tono === "enviado" || s.tono === "fuera" ? "Enviado" : "Fecha prevista"}</dt><dd>{cuando}</dd>
          {s.grupos > 1 ? <><dt>Grupos</dt><dd>{formatoConteo(s.grupos)} campañas de Mailchimp</dd></> : null}
          {alcance !== null ? (
            <>
              <dt>{s.entregados !== null ? "Entregados" : "Enviados"}</dt>
              <dd className="rec-carta-cifra">{formatoConteo(alcance)}{s.entregados !== null && s.enviados !== null ? ` de ${formatoConteo(s.enviados)}` : ""}</dd>
            </>
          ) : null}
        </dl>
        {aviso ? <p className={`rec-carta-aviso is-${s.tono}`} style={{ "--i": 3 } as CSSProperties}>{aviso}</p> : null}
        <div className="rec-carta-acciones" style={{ "--i": 3 } as CSSProperties}>
          <PulsoButton variant="secondary" size="accion" nav onClick={onAbrirCampana}>Abrir la campaña</PulsoButton>
          <span className="rec-carta-pasos">
            <PulsoButton variant="ghost" size="sm" disabled={!onAnterior} onClick={() => onAnterior?.()}><ChevronLeft size={14} aria-hidden /> Anterior</PulsoButton>
            <PulsoButton variant="ghost" size="sm" disabled={!onSiguiente} onClick={() => onSiguiente?.()}>Siguiente <ChevronRight size={14} aria-hidden /></PulsoButton>
          </span>
        </div>
      </div>
    </div>
  );
}
