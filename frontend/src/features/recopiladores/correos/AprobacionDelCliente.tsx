// Material de campo > Correo > Revisión > Aprobación del cliente (ADR 0155 §5, prototipo v42 `correo.revision.aprobacion`).
//
// Qué versión del correo aprobó el cliente y si cambió desde entonces. El analista anota cada hito (HTML enviado,
// correo de prueba, observaciones, aprobado); al aprobar, el backend guarda la huella del correo y desde ahí nombra lo
// que cambió. El HTML para el cliente es la "Vista para revisión" del editor, que no se toca: aquí se descarga igual.
//
// Contrato de Superficie: C1, los dos paneles declaran su grupo intrínseco; C3, sin hitos el historial dice qué falta;
// C4, el formulario de anotar queda a la vista bajo el historial y el scroll vertical es del panel de la pestaña.

import { useCallback, useEffect, useState } from "react";
import { mensajeDeError } from "../../../components/errorPresentation";
import { CampoFechaHora } from "../../../components/CampoFechaHora";

import {
  apiAnotarHitoDeAprobacion, apiAprobacionDelCorreo, apiQuitarHitoDeAprobacion,
  type AprobacionDelCorreo, type TipoDeHito,
} from "../../../api/materialCorreoAprobacion";
import { apiMailRevision, apiMailTemplate } from "../../../api/materialMail";
import { PreviaDelCorreoGuardado } from "./PreviaDelCorreoGuardado";
import { BandejaDeEntrada } from "./BandejaDeEntrada";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { AlertTriangle, Check, Download, Eye, ListChecks, Printer, X } from "../../../vendor/lucide-react";
import { PruebaParaAprobacion } from "../impreso/PruebaParaAprobacion";
import { MODULO_MATERIAL, archivoParaElKit } from "../entregas/modeloEntrega";
import { fechaCorta, fechaLocal } from "./modeloCalendarioDeEnvios";
import { fechasTrasElCierre } from "./estadoDelEnvio";
import { useEstadoDeLaRuta } from "./useEstadoDeLaRuta";
import "./aprobacionDelCliente.css";
import { pasosDeLaAprobacion, siguienteHito } from "./pasosDeLaAprobacion";
import { fechaConHora } from "../../../lib/formatoFecha";

type Lectura = { fase: "leyendo" } | { fase: "error"; causa: string } | { fase: "lista"; aprobacion: AprobacionDelCorreo };

type Props = { campaignId: string; nombre: string; onListo?: (listo: boolean) => void };

const ROTULO_DE_ESTADO = { sin_aprobar: "Sin aprobar", aprobado: "Aprobado", cambio_despues: "Cambió después de aprobar" } as const;
const TONO_DE_ESTADO = { sin_aprobar: "neutral", aprobado: "success", cambio_despues: "warn" } as const;

function ahoraLocal(): string {
  const d = new Date();
  return `${fechaLocal(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "lu 30.11, 18:05" a partir de AAAA-MM-DDTHH:MM. */
export function fechaDelHito(fecha: string): string {
  return fecha.includes("T") ? fechaConHora(fecha) : fechaCorta(fecha);
}

function causaDe(e: unknown, porDefecto: string): string {
  return mensajeDeError(e, porDefecto);
}

export function AprobacionDelCliente({ campaignId, nombre, onListo }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [tipo, setTipo] = useState<TipoDeHito>("html_enviado");
  const [fecha, setFecha] = useState(ahoraLocal);
  const [detalle, setDetalle] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const gen = useGeneracion({ titulo: "Correo para el cliente", modulo: MODULO_MATERIAL, formato: "html", articulo: "el" });
  const [imprimiendo, setImprimiendo] = useState(false);
  const ruta = useEstadoDeLaRuta(campaignId);
  // Los envíos de la campaña, para ver en la vista previa y en la bandeja el que el cliente revisa (2026-12-10).
  const [envios, setEnvios] = useState<{ send_id: string; label: string }[]>([]);
  const [envioVisto, setEnvioVisto] = useState<string | null>(null);
  const terminarImpresion = useCallback(() => setImprimiendo(false), []);
  const fallarImpresion = useCallback((causa: string) => { setImprimiendo(false); setFalla(causa); }, []);

  const leer = useCallback(async () => {
    try {
      const leida = await apiAprobacionDelCorreo(campaignId);
      setLectura({ fase: "lista", aprobacion: leida });
      setTipo(siguienteHito(leida.eventos));
    } catch (e) {
      setLectura({ fase: "error", causa: causaDe(e, "No se pudo leer la aprobación.") });
    }
  }, [campaignId]);
  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => {
    let vivo = true;
    apiMailTemplate(campaignId)
      .then((p) => { if (vivo) setEnvios(p.sends.map((s) => ({ send_id: s.send_id, label: s.label }))); })
      // Sin la lista de envíos la vista sigue con la invitación, como antes.
      .catch(() => { if (vivo) setEnvios([]); });
    return () => { vivo = false; };
  }, [campaignId]);
  useEffect(() => { onListo?.(lectura.fase !== "leyendo"); }, [lectura.fase, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  const anotar = async () => {
    setGuardando(true);
    setFalla(null);
    try {
      const a = await apiAnotarHitoDeAprobacion({ campaign_id: campaignId, tipo, fecha, detalle: detalle.trim() || undefined });
      setLectura({ fase: "lista", aprobacion: a });
      setTipo(siguienteHito(a.eventos));
      setDetalle("");
      setFecha(ahoraLocal());
    } catch (e) {
      setFalla(causaDe(e, "No se pudo anotar el hito."));
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (id: string) => {
    setFalla(null);
    try {
      const a = await apiQuitarHitoDeAprobacion(campaignId, id);
      setLectura({ fase: "lista", aprobacion: a });
      setTipo(siguienteHito(a.eventos));
    } catch (e) {
      setFalla(causaDe(e, "No se pudo quitar el hito."));
    }
  };

  const descargar = () => {
    void gen.ejecutar(async () => archivoParaElKit(await apiMailRevision({ campaign_ids: [campaignId], titulo: `Correo para revisar: ${nombre}`, envio: "todos" })));
  };

  if (lectura.fase === "leyendo") return <p className="rec-apr-nota" role="status">Leyendo la aprobación</p>;
  if (lectura.fase === "error") {
    return (
      <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
        <EstadoVacio tamano="normal" icono={<AlertTriangle size={20} aria-hidden />} titulo="No se pudo leer la aprobación" descripcion={lectura.causa} />
      </div>
    );
  }
  const a = lectura.aprobacion;
  return (
    <div className="rec-apr" data-qa-geometry-group="material-campo/correo/revision/aprobacion/paneles" data-qa-geometry-contract="intrinsic">
      <div className="rec-apr-columna">
      <Panel
        className="rec-apr-historial"
        title={<><ListChecks size={16} aria-hidden /> Historial de la aprobación</>}
        actions={<EstadoChip label={ROTULO_DE_ESTADO[a.estado]} tone={TONO_DE_ESTADO[a.estado]} />}
        data-qa-geometry-member
      >
        {/* Lo anotado y, a continuación, los pasos que faltan: cada hito aparece una vez. */}
        <ol className="rec-apr-linea" aria-label="Historial de la aprobación">
            {a.eventos.map((e) => (
              <li key={e.id} className="rec-apr-hito" data-tipo={e.tipo}>
                <span className="rec-apr-punto" aria-hidden><Check size={12} /></span>
                <div className="rec-apr-hito-cuerpo">
                  <div className="rec-apr-hito-cabeza">
                    <b>{e.rotulo}</b>
                    <span className="rec-apr-fecha">{fechaDelHito(e.fecha)}</span>
                  </div>
                  {e.detalle ? <p className="rec-apr-detalle">{e.detalle}</p> : null}
                </div>
                <PulsoButton className="rec-apr-quitar" variant="ghost" size="sm" aria-label={`Quitar ${e.rotulo}, ${fechaDelHito(e.fecha)}`} title="Quitar este hito" onClick={() => { void quitar(e.id); }}>
                  <X size={14} aria-hidden />
                </PulsoButton>
              </li>
            ))}
            {pasosDeLaAprobacion(a.eventos).filter((p) => p.estado !== "hecho").map((p) => (
              <li key={p.tipo} className="rec-apr-hito" data-estado={p.estado} aria-current={p.estado === "siguiente" ? "step" : undefined}>
                <span className="rec-apr-punto" aria-hidden />
                <div className="rec-apr-hito-cabeza">
                  <b>{a.tipos.find((t) => t.id === p.tipo)?.rotulo ?? p.rotulo}</b>
                  <span className="rec-apr-fecha">{p.estado === "siguiente" ? "Siguiente" : "Pendiente"}</span>
                </div>
              </li>
            ))}
        </ol>
        {a.estado === "cambio_despues" ? (
          <p className="rec-apr-aviso" role="status">
            <AlertTriangle size={14} aria-hidden /> El correo cambió después de la aprobación: conviene mandar otra prueba al cliente antes del próximo envío.
          </p>
        ) : null}
        <div className="rec-apr-form" role="group" aria-label="Anotar un hito">
          <PulsoSelect
            ariaLabel="Hito"
            value={tipo}
            onValueChange={(v) => setTipo(v as TipoDeHito)}
            options={a.tipos.map((t) => ({ value: t.id, label: t.rotulo }))}
          />
          <CampoFechaHora aria-label="Fecha y hora" value={fecha} onChange={setFecha} />
          <PulsoInput aria-label="Detalle" placeholder="Detalle, por ejemplo quién lo recibió o lo aprobó" maxLength={200} value={detalle} onChange={(ev) => setDetalle(ev.target.value)} />
          <PulsoButton variant="primary" disabled={guardando || !fecha} onClick={() => { void anotar(); }}>Anotar</PulsoButton>
        </div>
        {falla ? <p className="rec-apr-falla" role="alert">{falla}</p> : null}
      </Panel>
      <Panel
        className="rec-apr-version"
        title={<><Eye size={16} aria-hidden /> Prueba para el cliente</>}
        actions={(
          <span className="rec-apr-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={imprimiendo} onClick={() => { setFalla(null); setImprimiendo(true); }}
              ayuda="Cada envío con su asunto y el correo, y un recuadro de aprobación con firma">
              <Printer size={14} aria-hidden /> Imprimir prueba
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" disabled={gen.estado.fase === "en_curso"} onClick={descargar}>
              <Download size={14} aria-hidden /> Descargar HTML
            </PulsoButton>
          </span>
        )}
        data-qa-geometry-member
      >
        <div className="rec-apr-version-cuerpo" data-qa-geometry-group="material-campo/correo/revision/aprobacion/cambios" data-qa-geometry-contract="intrinsic">
        <p className="rec-apr-nota" data-qa-geometry-member>El HTML lleva cada envío, con su asunto, su fecha y a quién va, en computadora y en celular, con la persona de ejemplo, para adjuntarlo al cliente.</p>
        {/* Los cambios desde la aprobación solo existen si hubo una (Gonzalo 10-12: sin aprobación no se muestran). */}
        {a.estado === "sin_aprobar" ? null : a.cambios.length ? (
          <>
            <p className="rec-apr-nota" data-qa-geometry-member>Aprobado el {fechaDelHito(a.aprobado_en ?? "")}. Desde entonces cambió:</p>
            <ul className="rec-apr-cambios" data-qa-geometry-member>{a.cambios.map((c) => <li key={c}>{c}</li>)}</ul>
          </>
        ) : (
          <p className="rec-apr-nota" data-qa-geometry-member>Aprobado el {fechaDelHito(a.aprobado_en ?? "")}. El correo no cambió desde entonces.</p>
        )}
        </div>
        <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
      </Panel>
      <BandejaDeEntrada campaignId={campaignId} sendId={envioVisto} remitente={ruta.estado?.remitente.from_name ?? null} leyendo={!ruta.estado && !ruta.error} />
      </div>
      {/* Revamp 2026-12-08: lo que el cliente aprueba, a la vista junto a su historial. El cliente aprueba cada envío,
          no solo la invitación: la tarjeta deja elegir cuál se ve (2026-12-10). */}
      <PreviaDelCorreoGuardado
        campaignId={campaignId}
        titulo="El correo que se aprueba"
        sendId={envioVisto}
        envios={envios}
        onSendId={setEnvioVisto}
        avisos={fechasTrasElCierre(ruta.estado, envioVisto)}
      />
      {imprimiendo ? (
        <PruebaParaAprobacion campaignId={campaignId} nombre={nombre} aprobacion={a} alTerminar={terminarImpresion} alFallar={fallarImpresion} />
      ) : null}
    </div>
  );
}
