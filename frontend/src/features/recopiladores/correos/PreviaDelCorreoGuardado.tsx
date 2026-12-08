// La vista previa del correo GUARDADO de una campaña, fuera del editor (revamp 2026-12-08).
//
// La usan Revisión > Lista de prueba y Revisión > Aprobación del cliente: es lo que recibe la lista de prueba y
// lo que el cliente aprueba, con la persona de ejemplo. Se pide al backend (`mail-template/preview`, la misma
// vista del editor) y se pinta en un iframe aislado, a escala del ancho de la tarjeta. Computadora o celular se
// elige aquí; no toca el borrador del editor.
//
// Contrato de Superficie: la tarjeta tiene alto propio (C2): el correo se desplaza dentro de su marco y la
// página no crece con él. Sin plantilla o con error, el vacío vive dentro del marco con su causa (C3).

import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";

import { apiMailPreview } from "../../../api/materialMail";
import { Panel } from "../../../components/Panel";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { AlertTriangle, Eye, Loader2 } from "../../../vendor/lucide-react";
import "../territorial/territorial.css";
import "./previaDelCorreoGuardado.css";

type Dispositivo = "computadora" | "celular";

/** Ancho al que se diseña el correo y ancho de un celular, en px del correo. */
const ANCHO: Record<Dispositivo, number> = { computadora: 640, celular: 380 };
const DISPOSITIVOS = [["computadora", "Computadora"], ["celular", "Celular"]] as const;

type Lectura = { fase: "leyendo" } | { fase: "lista"; html: string } | { fase: "error"; causa: string };

export function PreviaDelCorreoGuardado({ campaignId, titulo = "Vista previa del correo" }: { campaignId: string; titulo?: string }) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [dispositivo, setDispositivo] = useState<Dispositivo>("computadora");
  const [ancho, setAncho] = useState(0);
  const [alto, setAlto] = useState(0);
  const marco = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let vivo = true;
    setLectura({ fase: "leyendo" });
    apiMailPreview({ mode: "preview", campaign_id: campaignId, ejemplo: "femenino" })
      .then((p) => { if (vivo) setLectura({ fase: "lista", html: p.html }); })
      .catch((e: unknown) => { if (vivo) setLectura({ fase: "error", causa: e instanceof Error ? e.message : "No se pudo pintar el correo." }); });
    return () => { vivo = false; };
  }, [campaignId]);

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
