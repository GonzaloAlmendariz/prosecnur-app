// Un envío en el paso de borradores: su estado frente al correo de hoy, la comparación de destinatarios que se hace
// antes de crear, y reemplazar o eliminar borradores. Reemplazar crea el nuevo y borra el anterior en Mailchimp.

import { useState, type ReactNode } from "react";

import {
  apiCorregirDestinatarios, apiDeshacerDestinatarios, apiDestinatarios, apiEliminarBorrador,
  type BorradorAnterior, type DestinatariosDelEnvio,
} from "../../../../api/mailchimpBorradores";
import type { EnvioDeLaRuta, EstadoDeLaRuta, RevisionDeMailchimp } from "../../../../api/mailchimpRuta";
import { apiCrearBorrador } from "../../../../api/mailchimpSync";
import { Alert } from "../../../../components/Alert";
import { pedirConfirmacion } from "../../../../components/ConfirmarAccion";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { Fecha } from "../../../../components/Fecha";
import { fechaConHora, fechaCorta } from "../../../../lib/formatoFecha";
import { ExternalLink, FilePen, Trash2 } from "../../../../vendor/lucide-react";
import { paraActualizar, useQuienRespondioAlDia } from "../useQuienRespondioAlDia";
import { ComparacionDeDestinatarios } from "./ComparacionDeDestinatarios";
import { chipDelBorrador, diferenciaEnPalabras, estadoDelBorrador, hayDiferencia } from "./modeloBorrador";
import { borradorConOtraEtiqueta, destinatariosDelEnvio, detalleDelBorrador, envioEnCamino } from "./modeloRuta";
import { textoDeError } from "./useAccion";

type Tarea = "comparando" | "creando" | "corrigiendo" | "eliminando" | null;
type Props = { envio: EnvioDeLaRuta; estado: EstadoDeLaRuta; bloqueado: string; onCambio: () => void; children?: ReactNode };

export function FilaDeEnvio({ envio, estado, bloqueado, onCambio, children }: Props) {
  const [tarea, setTarea] = useState<Tarea>(null);
  const [error, setError] = useState("");
  const [recuperado, setRecuperado] = useState(false);
  const [comparacion, setComparacion] = useState<{ datos: DestinatariosDelEnvio; crear: boolean } | null>(null);
  const b = envio.borrador;
  const st = b?.mailchimp?.estado ?? null;
  const vivo = Boolean(b) && st !== "borrado";
  const enCamino = envioEnCamino(envio);
  const situacion = estadoDelBorrador(envio);
  const desactualizado = Boolean(b?.diferencias.length) || borradorConOtraEtiqueta(envio);
  const puedeCrear = !enCamino || (st === "schedule" && desactualizado);
  const siguiente = vivo ? "Reemplazar el borrador" : "Crear el borrador";
  const destinatarios = destinatariosDelEnvio(estado, envio);
  const donde = { campaign_id: estado.campaign_id, send_id: envio.send_id, list_id: estado.audiencia.list_id };
  // D3 (decisión de Gonzalo del 2026-12-10): antes de crear el borrador de un recordatorio se vuelve a leer quién
  // respondió, para que la etiqueta que el envío excluye esté al día. Si no se puede leer desde aquí (falta
  // elegir la encuesta), se crea igual y queda el aviso de siempre.
  const alDia = useQuienRespondioAlDia(estado, () => undefined);
  const releer = Boolean(envio.excluye) && paraActualizar(estado).puede;

  const correr = async (que: Exclude<Tarea, null>, falla: string, accion: () => Promise<void>) => {
    setTarea(que); setError("");
    try { await accion(); } catch (e) { setError(textoDeError(e, falla)); } finally { setTarea(null); }
  };

  const crear = async () => {
    const reemplaza = vivo && b ? b.mailchimp_campaign_id : "";
    const r = await apiCrearBorrador({ ...donde, from_name: estado.remitente.from_name, reply_to: estado.remitente.reply_to });
    setRecuperado(r.recuperado);
    setComparacion(null);
    // El nuevo ya existe: si borrar el anterior falla, la fila muestra los dos y se puede borrar desde ahí.
    try {
      if (reemplaza && reemplaza !== r.mailchimp_campaign_id) {
        await apiEliminarBorrador({ campaign_id: donde.campaign_id, send_id: donde.send_id, mailchimp_campaign_id: reemplaza, programado: st === "schedule" });
      }
    } finally {
      onCambio();
    }
  };

  const pedirCrear = async () => {
    if (st === "schedule" && !(await pedirConfirmacion({
      titulo: "Reemplazar un borrador programado",
      causa: `Está programado en Mailchimp${b?.mailchimp?.send_time ? ` para el ${fechaConHora(b.mailchimp.send_time)}` : ""}. Se borra y el nuevo queda sin fecha: hay que programarlo otra vez en Mailchimp.`,
      accion: "Reemplazar", icono: "reemplazar",
    }))) return;
    await correr("creando", "No se pudo crear el borrador.", async () => {
      if (releer && !(await alDia.actualizar())) return;
      const datos = await apiDestinatarios(donde);
      if (hayDiferencia(datos)) { setComparacion({ datos, crear: true }); return; }
      await crear();
    });
  };

  const eliminar = async (a: BorradorAnterior) => {
    const programado = a.estado === "schedule";
    if (!(await pedirConfirmacion({
      titulo: "Eliminar el borrador anterior",
      causa: programado ? `Está programado en Mailchimp para el ${fechaConHora(a.send_time)}. Al eliminarlo no se envía.` : `Se borra en Mailchimp el borrador creado el ${fechaConHora(a.at)}.`,
      accion: "Eliminar", icono: "quitar",
    }))) return;
    await correr("eliminando", "No se pudo eliminar el borrador.", async () => {
      await apiEliminarBorrador({ campaign_id: donde.campaign_id, send_id: donde.send_id, mailchimp_campaign_id: a.mailchimp_campaign_id, programado });
      onCambio();
    });
  };

  const detalle = detalleDelBorrador(envio);
  const ocupado = tarea !== null || alDia.actualizando;
  const rotulo = alDia.actualizando ? "Leyendo quién respondió" : tarea === "creando" ? "Creando" : siguiente;

  return (
    <li className="rec-ruta-envio">
      <div className="rec-ruta-envio-cabeza">
        <span className="rec-ruta-envio-nombre">{envio.label}</span>
        {envio.date ? <span className="rec-ruta-envio-fecha"><Fecha valor={envio.date}>{fechaCorta(envio.date)}</Fecha></span> : null}
        <EstadoChip {...chipDelBorrador(envio)} />
      </div>
      {situacion === "salio" ? null : <p className="rec-ruta-nota">{destinatarios.texto}</p>}
      {detalle ? <p className="rec-ruta-nota">{detalle}</p> : null}
      {b?.diferencias.length && situacion !== "salio" && situacion !== "borrado" ? (
        <dl className="rec-borrador-diferencias" aria-label="Diferencia con el correo de hoy">
          {b.diferencias.map((d) => {
            const { campo, antes, ahora } = diferenciaEnPalabras(d);
            return <div key={d.campo}><dt>{campo}</dt><dd>{antes ? <><s>{antes}</s> </> : null}{ahora}</dd></div>;
          })}
        </dl>
      ) : null}
      {b?.anteriores.length ? (
        <ul className="rec-borrador-anteriores" aria-label="Otros borradores de este envío">
          {b.anteriores.map((a) => (
            <li key={a.mailchimp_campaign_id}>
              <span>{a.estado === "schedule" ? `Otro borrador, programado para el ${fechaConHora(a.send_time)}` : `Otro borrador, creado el ${fechaConHora(a.at)}`}. También se puede enviar.</span>
              <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => void eliminar(a)}>
                <Trash2 size={14} aria-hidden /> {tarea === "eliminando" ? "Eliminando" : "Eliminar"}
              </PulsoButton>
            </li>
          ))}
        </ul>
      ) : null}
      {envio.revision != null && !envio.revision.listo ? <p className="rec-ruta-nota">Este envío tiene puntos por corregir en la Revisión del editor.</p> : null}
      {destinatarios.aviso ? <Alert kind="warn">{destinatarios.aviso}</Alert> : null}
      {borradorConOtraEtiqueta(envio) ? (
        <Alert kind="warn">Este borrador se dirige a una etiqueta anterior y no a la lista cargada ahora. Reemplázalo.</Alert>
      ) : null}
      {comparacion ? (
        <ComparacionDeDestinatarios
          datos={comparacion.datos}
          ocupado={ocupado}
          siguiente={comparacion.crear ? siguiente : ""}
          onCerrar={() => setComparacion(null)}
          onContinuar={() => void correr("creando", "No se pudo crear el borrador.", crear)}
          onCorregir={() => void correr("corrigiendo", "No se pudieron cambiar las etiquetas en Mailchimp.", async () => {
            const datos = await apiCorregirDestinatarios(donde);
            setComparacion({ datos, crear: comparacion.crear });
            if (comparacion.crear && !datos.de_mas.length) await crear();
          })}
          onDeshacer={() => void correr("corrigiendo", "No se pudo deshacer la corrección.", async () => {
            setComparacion({ datos: await apiDeshacerDestinatarios(donde), crear: comparacion.crear });
          })}
        />
      ) : null}
      <div className="rec-ruta-acciones">
        {puedeCrear && !comparacion?.crear ? (
          <PulsoButton
            variant={vivo && !desactualizado ? "secondary" : "primary"}
            size="sm"
            disabled={Boolean(bloqueado) || ocupado}
            title={bloqueado || undefined}
            onClick={() => void pedirCrear()}
          >
            <FilePen size={14} aria-hidden /> {rotulo}
          </PulsoButton>
        ) : null}
        {vivo && b?.edit_url ? (
          <PulsoButtonEnlace variant="secondary" size="sm" href={b.edit_url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} aria-hidden /> Abrir en Mailchimp
          </PulsoButtonEnlace>
        ) : null}
        {!bloqueado && !comparacion && situacion !== "salio" ? (
          <PulsoButton variant="ghost" size="sm" disabled={ocupado}
            onClick={() => void correr("comparando", "No se pudieron leer las etiquetas de Mailchimp.", async () => setComparacion({ datos: await apiDestinatarios(donde), crear: false }))}>
            {tarea === "comparando" ? "Comparando" : "Comparar destinatarios"}
          </PulsoButton>
        ) : null}
      </div>
      {vivo && !enCamino && b?.mailchimp?.revision ? <RevisionDeMailchimpDelBorrador revision={b.mailchimp.revision} /> : null}
      {releer && !enCamino ? <p className="rec-ruta-nota">Al crearlo, primero se vuelve a leer quién respondió.</p> : null}
      {alDia.aviso ? <p className="rec-ruta-nota is-aviso" role="status">{alDia.aviso}</p> : null}
      {recuperado ? (
        <p className="rec-ruta-nota" role="status">Mailchimp ya había creado este borrador en un intento anterior sin respuesta. Se usa ese y no hay otro.</p>
      ) : null}
      {error || alDia.error ? <p className="rec-ruta-error" role="alert">{error || alDia.error}</p> : null}
      {children}
    </li>
  );
}

// M1 "Listo para salir": lo que Mailchimp revisa del borrador antes de dejarlo enviar, con sus palabras (vienen de
// Mailchimp, en su idioma). Se lee al abrir este paso.
function RevisionDeMailchimpDelBorrador({ revision }: { revision: RevisionDeMailchimp }) {
  if (revision.listo && !revision.observaciones.length) {
    return <p className="rec-ruta-nota is-listo">Mailchimp revisó el borrador: está listo para enviar.</p>;
  }
  return (
    <div className="rec-ruta-revision-mc">
      <p className="rec-ruta-nota">
        {revision.listo ? "Mailchimp lo deja enviar, con estas observaciones:" : "Mailchimp no lo deja enviar todavía:"}
      </p>
      <ul>
        {revision.observaciones.map((o, i) => (
          <li key={`${o.titulo}-${i}`} className={o.tipo === "error" ? "is-error" : "is-aviso"}>
            <b>{o.titulo}</b>{o.detalle ? `: ${o.detalle}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
