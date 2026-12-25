// La vista previa del correo GUARDADO de una campaña, fuera del editor (revamp 2026-12-08).
//
// La usan Revisión > Lista de prueba y Revisión > Aprobación del cliente: es lo que recibe la lista de prueba y
// lo que el cliente aprueba, con la persona de ejemplo. Se pide al backend (`mail-template/preview`, la misma
// vista del editor) y se pinta en un iframe aislado, a escala del ancho de la tarjeta. Computadora o celular se
// elige aquí; no toca el borrador del editor.
//
// El envío (2026-12-10): cada recordatorio tiene su asunto y su apertura, así que la vista pinta el envío que se
// prueba o se aprueba, no siempre la invitación. Con `envios`, el selector vive en la cabecera de la tarjeta; con solo
// `sendId`, el envío lo elige la vista que la contiene (la Lista de prueba ya tiene su selector).
//
// Contrato de Superficie: la tarjeta tiene alto propio (C2): el correo se desplaza dentro de su marco y la
// página no crece con él. Sin plantilla o con error, el vacío vive dentro del marco con su causa (C3).

import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";

import { apiMailPreview } from "../../../api/materialMail";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Alert } from "../../../components/Alert";
import { Panel } from "../../../components/Panel";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { AlertTriangle, Eye, Loader2 } from "../../../vendor/lucide-react";
import "../territorial/territorial.css";
import "./previaDelCorreoGuardado.css";

type Dispositivo = "computadora" | "celular";

/** Ancho al que se diseña el correo y ancho de un celular, en px del correo. */
const ANCHO: Record<Dispositivo, number> = { computadora: 640, celular: 380 };
const DISPOSITIVOS = [["computadora", "Computadora"], ["celular", "Celular"]] as const;

type Lectura = { fase: "leyendo" } | { fase: "lista"; html: string } | { fase: "error"; causa: string };

type Props = {
  campaignId: string;
  titulo?: string;
  /** El envío que se pinta; sin él, la invitación. */
  sendId?: string | null;
  /** Con dos envíos o más, la tarjeta ofrece elegir cuál se ve. */
  envios?: readonly { send_id: string; label: string }[];
  onSendId?: (sendId: string) => void;
  /** Lo que conviene ver antes de dar por bueno este correo. */
  avisos?: readonly string[];
};

export function PreviaDelCorreoGuardado({ campaignId, titulo = "Vista previa del correo", sendId = null, envios = [], onSendId, avisos = [] }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [dispositivo, setDispositivo] = useState<Dispositivo>("computadora");
  const [ancho, setAncho] = useState(0);
  const [alto, setAlto] = useState(0);
  const marco = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let vivo = true;
    setLectura({ fase: "leyendo" });
    apiMailPreview({ mode: "preview", campaign_id: campaignId, ejemplo: "femenino", envio: sendId ? { send_id: sendId } : null })
      .then((p) => { if (vivo) setLectura({ fase: "lista", html: p.html }); })
      .catch((e: unknown) => { if (vivo) setLectura({ fase: "error", causa: mensajeDeError(e, "No se pudo pintar el correo.") }); });
    return () => { vivo = false; };
  }, [campaignId, sendId]);

  useEffect(() => {
    const el = marco.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setAncho(el.clientWidth));
    ro.observe(el);
    setAncho(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const medir = useCallback((ev: SyntheticEvent<HTMLIFrameElement>) => {
    const doc = ev.currentTarget.contentDocument;
    if (doc?.documentElement) setAlto(doc.documentElement.scrollHeight);
  }, []);

  const base = ANCHO[dispositivo];
  const escala = ancho > 0 ? Math.min(1, (ancho - 32) / base) : 1;

  return (
    <Panel
      className="rec-previa"
      title={<><Eye size={16} aria-hidden /> {titulo}</>}
      actions={(
        <GlidingRadioGroup
          value={dispositivo}
          options={DISPOSITIVOS}
          getOptionValue={(o) => o[0]}
          onValueChange={(v) => { setAlto(0); setDispositivo(v); }}
          className="rec-terr-opciones rec-previa-dispositivo"
          aria-label="Dispositivo de la vista previa"
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
      )}
    >
      {envios.length > 1 && onSendId ? (
        <div className="rec-previa-envio-fila">
          <span className="rec-previa-envio-rotulo">Envío</span>
          <PulsoSelect
            size="sm"
            className="rec-previa-envio"
            ariaLabel="Envío de la vista previa"
            value={sendId ?? envios[0].send_id}
            onValueChange={(v) => { setAlto(0); onSendId(v); }}
            options={envios.map((e) => ({ value: e.send_id, label: e.label || e.send_id }))}
          />
        </div>
      ) : null}
      {avisos.map((a) => <Alert key={a} kind="warn">{a}</Alert>)}
      <div ref={marco} className="rec-previa-marco" data-qa-geometry-capacity="owned">
        {lectura.fase === "leyendo" ? (
          <p className="rec-previa-estado" role="status"><Loader2 size={14} className="pulso-spin" aria-hidden /> Pintando el correo</p>
        ) : lectura.fase === "error" ? (
          <p className="rec-previa-estado is-error" role="alert"><AlertTriangle size={14} aria-hidden /> {lectura.causa}</p>
        ) : (
          <div className="rec-previa-hoja" style={{ width: base * escala, height: alto ? alto * escala : undefined }}>
            <iframe
              key={dispositivo}
              title={`Correo en ${dispositivo}`}
              sandbox="allow-same-origin"
              srcDoc={lectura.html}
              onLoad={medir}
              scrolling="no"
              style={{ width: base, height: alto || 900, transform: `scale(${escala})` }}
            />
          </div>
        )}
      </div>
      <p className="rec-previa-pie">Con la persona de ejemplo y el correo guardado; los cambios sin guardar del editor no se ven aquí.</p>
    </Panel>
  );
}
