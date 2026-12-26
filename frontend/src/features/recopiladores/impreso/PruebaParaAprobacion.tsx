// Revisión › Aprobación del cliente › "Imprimir prueba": la prueba del correo que el cliente revisa y firma, en A4.
//
// Primera hoja: la campaña, los envíos con su fecha, destinatarios y asunto, y el estado de la aprobación. Luego una
// hoja por envío con el asunto, el texto de vista previa y el correo tal como sale (la persona de ejemplo, ancho de
// computadora). Al final, el recuadro de aprobación (observaciones, nombre, cargo, fecha y firma).
//
// El correo se pinta en una raíz de sombra (shadow DOM): sus estilos no tocan la app y, a diferencia de un iframe,
// el navegador lo parte entre páginas al imprimir. Se lee el correo GUARDADO: lo que el editor tenga sin guardar no
// sale, igual que en la vista previa de la pestaña.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { apiMaterialCorreoCronograma } from "../../../api/materialCorreoCronograma";
import type { AprobacionDelCorreo } from "../../../api/materialCorreoAprobacion";
import { apiMailPreview } from "../../../api/materialMail";
import { formatoConteo } from "../../../lib/formatoNumero";
import { fechaLarga } from "../../../lib/formatoFecha";
import "./impreso.css";
import { useImpresion } from "./useImpresion";
import { fechaCorta } from "../correos/modeloCalendarioDeEnvios";
import "./pruebaParaAprobacion.css";
import { Fecha } from "../../../components/Fecha";
import { mensajeDeError } from "../../../components/errorPresentation";

type EnvioImpreso = { sendId: string; label: string; fecha: string | null; destinatarios: string; asunto: string; preheader: string; html: string };

type Props = {
  campaignId: string;
  nombre: string;
  aprobacion: AprobacionDelCorreo;
  alTerminar: () => void;
  /** No se pudo armar la prueba: la causa, para mostrarla en la pestaña. */
  alFallar: (causa: string) => void;
  imprimir?: () => void;
};

const ROTULO_DE_ESTADO = { sin_aprobar: "Sin aprobar", aprobado: "Aprobado", cambio_despues: "Cambió después de aprobar" } as const;

/** Lee los envíos de la campaña (del cronograma del estudio) y pinta cada uno con la persona de ejemplo. */
async function leerEnvios(campaignId: string): Promise<{ envios: EnvioImpreso[]; estudio: string }> {
  const cronograma = await apiMaterialCorreoCronograma();
  const fase = cronograma.fases.find((f) => f.campaign_id === campaignId) ?? null;
  const actividades = fase?.actividades ?? [];
  const pedidos = actividades.length ? actividades.map((a) => ({ sendId: a.send_id, label: a.label, fecha: a.fecha ?? null, destinatarios: a.destinatarios.replace(/^Destinatarios:\s*/i, "") })) : [null];
  const envios = await Promise.all(pedidos.map(async (a) => {
    const p = await apiMailPreview({ mode: "preview", campaign_id: campaignId, ejemplo: "femenino", envio: a ? { send_id: a.sendId } : null });
    return {
      sendId: a?.sendId ?? p.send?.send_id ?? "invitacion",
      label: a?.label ?? p.send?.label ?? "Invitación",
      fecha: a?.fecha ?? p.send?.date ?? null,
      destinatarios: a?.destinatarios ?? "",
      asunto: p.subject,
      preheader: p.preheader,
      html: p.html,
    };
  }));
  return { envios, estudio: cronograma.estudio };
}

/** El correo en una raíz de sombra, a su ancho de diseño. */
function CorreoEnSombra({ html }: { html: string }) {
  const host = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const raiz = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    // El HTML del correo es el del backend (la misma vista previa del editor); sin scripts por construcción.
    raiz.innerHTML = html;
  }, [html]);
  return <div ref={host} className="rec-imp-correo" />;
}

export function PruebaParaAprobacion({ campaignId, nombre, aprobacion, alTerminar, alFallar, imprimir }: Props) {
  const [datos, setDatos] = useState<{ envios: EnvioImpreso[]; estudio: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    leerEnvios(campaignId)
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e: unknown) => { if (vivo) alFallar(mensajeDeError(e, "No se pudo armar la prueba del correo.")); });
    return () => { vivo = false; };
  }, [alFallar, campaignId]);

  useImpresion(alTerminar, datos !== null, imprimir);

  if (!datos) return null;
  const { envios, estudio } = datos;
  const pie = <footer className="rec-imp-pie">{nombre}, prueba impresa el {fechaLarga(new Date())}</footer>;

  return createPortal(
    <div className="rec-impresion" aria-hidden="true">
      <section className="rec-imp-hoja">
        <header className="rec-imp-cabeza">
          <p className="rec-imp-antetitulo">Prueba de correo para aprobación</p>
          <h1 className="rec-imp-titulo">{nombre}</h1>
          {estudio ? <p className="rec-imp-sub">{estudio}</p> : null}
        </header>
        <section className="rec-imp-bloque">
          <h2 className="rec-imp-h2">Envíos de la campaña</h2>
          <table className="rec-imp-tabla">
            <thead><tr><th>Envío</th><th>Fecha</th><th>Destinatarios</th><th>Asunto</th></tr></thead>
            <tbody>
              {envios.map((e) => (
                <tr key={e.sendId}>
                  <td><b>{e.label}</b></td>
                  <td className="rec-imp-nowrap"><Fecha valor={e.fecha}>{e.fecha ? fechaCorta(e.fecha) : "Sin fecha"}</Fecha></td>
                  <td>{e.destinatarios || "todos"}</td>
                  <td>{e.asunto}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="rec-imp-bloque">
          <h2 className="rec-imp-h2">Estado de la aprobación</h2>
          <p className="rec-imp-estado">{ROTULO_DE_ESTADO[aprobacion.estado]}</p>
          {aprobacion.eventos.length ? (
            <table className="rec-imp-tabla">
              <tbody>
                {aprobacion.eventos.map((e) => (
                  <tr key={e.id}><td className="rec-imp-nowrap">{fechaCorta(e.fecha.slice(0, 10))}</td><td>{e.rotulo}{e.detalle ? `: ${e.detalle}` : ""}</td></tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {aprobacion.estado === "cambio_despues" && aprobacion.cambios.length ? (
            <p className="rec-imp-nota">Cambió después de la aprobación: {aprobacion.cambios.join("; ")}.</p>
          ) : null}
        </section>
        {pie}
      </section>

      {envios.map((e, i) => (
        <section key={e.sendId} className="rec-imp-hoja rec-imp-hoja-correo">
          <header className="rec-imp-cabeza rec-imp-cabeza-envio">
            <p className="rec-imp-antetitulo">Envío {formatoConteo(i + 1)} de {formatoConteo(envios.length)}</p>
            <h1 className="rec-imp-titulo">{e.label}</h1>
            <p className="rec-imp-sub">{[e.fecha ? fechaCorta(e.fecha) : null, e.destinatarios ? `Destinatarios: ${e.destinatarios}` : null].filter(Boolean).join(", ")}</p>
          </header>
          <dl className="rec-imp-bandeja">
            <div><dt>Asunto</dt><dd>{e.asunto || "Sin asunto"}</dd></div>
            <div><dt>Texto de vista previa</dt><dd>{e.preheader || "Sin texto de vista previa"}</dd></div>
          </dl>
          <div className="rec-imp-correo-marco">
            <CorreoEnSombra html={e.html} />
          </div>
          <p className="rec-imp-pie-nota">Con la persona de ejemplo "Ana"; cada destinatario recibe su nombre y su enlace.</p>
        </section>
      ))}

      <section className="rec-imp-hoja rec-imp-firma">
        <header className="rec-imp-cabeza">
          <p className="rec-imp-antetitulo">Aprobación</p>
          <h1 className="rec-imp-titulo">{nombre}</h1>
        </header>
        <p className="rec-imp-texto">
          Revisé {envios.length === 1 ? "el envío" : `los ${formatoConteo(envios.length)} envíos`} de esta prueba: asunto, texto de vista previa y cuerpo del correo.
        </p>
        <div className="rec-imp-opciones">
          <span className="rec-imp-casilla" aria-hidden /> Aprobado sin cambios
          <span className="rec-imp-casilla" aria-hidden /> Aprobado con las observaciones de abajo
          <span className="rec-imp-casilla" aria-hidden /> No aprobado
        </div>
        <div className="rec-imp-observaciones">
          <span className="rec-imp-rotulo">Observaciones</span>
          {Array.from({ length: 6 }, (_, k) => <span key={k} className="rec-imp-linea" />)}
        </div>
        <div className="rec-imp-firmas">
          {["Nombre", "Cargo", "Fecha", "Firma"].map((r) => (
            <div key={r} className="rec-imp-firma-campo"><span className="rec-imp-linea" /><span className="rec-imp-rotulo">{r}</span></div>
          ))}
        </div>
        {pie}
      </section>
    </div>,
    document.body,
  );
}
