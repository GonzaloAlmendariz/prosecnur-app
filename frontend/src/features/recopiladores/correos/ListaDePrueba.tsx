// Material de campo > Correo > Revisión > Lista de prueba (ADR 0155 §5, prototipo v42 `correo.revision.prueba`).
//
// El equipo que recibe un envío real del correo con su nombre y un enlace de prueba, en lugar de la prueba de
// Mailchimp ("Test First Name"). La lista es del estudio; cada campaña elige a quién incluye. "Preparar prueba real"
// sube al equipo a la audiencia con la etiqueta de prueba y deja el borrador en Mailchimp: el envío se hace allá.
// La audiencia y el remitente son los del estudio, los de Entrega › Envío por Mailchimp (pasos 2 y 3, en el .pulso).
//
// Contrato de Superficie: C1, el panel declara su grupo intrínseco; C3, sin personas la tabla cede a un vacío con su
// causa; C4, el formulario de agregar y la acción quedan a la vista bajo la tabla.

import { PreviaDelCorreoGuardado } from "./PreviaDelCorreoGuardado";
import { BandejaDeEntrada } from "./BandejaDeEntrada";
import "./aprobacionDelCliente.css";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  apiGuardarListaDePrueba, apiIncluirEnPrueba, apiListaDePrueba, apiPrepararPruebaReal, type ListaDePrueba as Lista, type PersonaDePrueba,
} from "../../../api/materialCorreoPrueba";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { AlertTriangle, Plus, Send, Users, X } from "../../../vendor/lucide-react";
import { fechaDelHito } from "./AprobacionDelCliente";
import { IrA, hrefDeAudiencia } from "../seguimiento/enlacesDeSeguimiento";
import { remitenteListo } from "./ruta/modeloRuta";
import { fechasTrasElCierre } from "./estadoDelEnvio";
import { useEstadoDeLaRuta } from "./useEstadoDeLaRuta";
import { useConsumirLlegada } from "./llegada";
import "./listaDePrueba.css";

type Lectura = { fase: "leyendo" } | { fase: "error"; causa: string } | { fase: "lista"; lista: Lista };

type Props = {
  campaignId: string;
  onListo?: (listo: boolean) => void;
};

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function causaDe(e: unknown, porDefecto: string): string {
  return mensajeDeError(e, porDefecto);
}

export function ListaDePrueba({ campaignId, onListo }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [nueva, setNueva] = useState({ nombre: "", equipo: "", correo: "" });
  const [envio, setEnvio] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);

  const leer = useCallback(async () => {
    try {
      setLectura({ fase: "lista", lista: await apiListaDePrueba(campaignId) });
    } catch (e) {
      setLectura({ fase: "error", causa: causaDe(e, "No se pudo leer la lista de prueba.") });
    }
  }, [campaignId]);
  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => () => onListo?.(false), [onListo]);

  // Desde el editor, "Mandar a la lista de prueba" llega con el envío que se miraba (M2).
  useConsumirLlegada("envioDePrueba", lectura.fase === "lista", (sendId) => {
    if (lectura.fase === "lista" && lectura.lista.envios.some((e) => e.send_id === sendId)) setEnvio(sendId);
  });

  const ruta = useEstadoDeLaRuta(campaignId);
  // Lista sin leer o audiencia y remitente sin leer: la vista todavía no dice si se puede preparar la prueba.
  const rutaLeida = Boolean(ruta.estado) || Boolean(ruta.error);
  useEffect(() => { onListo?.(lectura.fase !== "leyendo" && rutaLeida); }, [lectura.fase, rutaLeida, onListo]);
  const mailchimp = useMemo(() => {
    const listId = ruta.estado?.audiencia.list_id ?? "";
    const remitente = ruta.estado?.remitente ?? { from_name: "", reply_to: "" };
    const faltaAudiencia = !listId;
    const faltaRemitente = !ruta.estado || !remitenteListo(ruta.estado);
    return { listId, remitente, faltaAudiencia, faltaRemitente, listo: Boolean(ruta.estado) && !faltaAudiencia && !faltaRemitente };
  }, [ruta.estado]);

  const correr = async (accion: () => Promise<Lista>, porDefecto: string) => {
    setOcupado(true);
    setFalla(null);
    try {
      setLectura({ fase: "lista", lista: await accion() });
      return true;
    } catch (e) {
      setFalla(causaDe(e, porDefecto));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  if (lectura.fase === "leyendo") return <p className="rec-pru-nota" role="status">Leyendo la lista de prueba</p>;
  if (lectura.fase === "error") {
    return (
      <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
        <EstadoVacio tamano="normal" icono={<AlertTriangle size={20} aria-hidden />} titulo="No se pudo leer la lista de prueba" descripcion={lectura.causa} />
      </div>
    );
  }
  const l = lectura.lista;
  const envioElegido = envio || l.envios[0]?.send_id || "";
  const envioRotulo = l.envios.length > 1 ? (l.envios.find((e) => e.send_id === envioElegido)?.label ?? "") : "";
  const sinDatos = (p: { nombre: string; equipo: string; correo: string; id?: string }) => ({ id: p.id, nombre: p.nombre, equipo: p.equipo, correo: p.correo });
  const nuevaValida = nueva.nombre.trim() && CORREO.test(nueva.correo.trim());

  const agregar = async () => {
    const ok = await correr(() => apiGuardarListaDePrueba(campaignId, [...l.personas.map(sinDatos), { nombre: nueva.nombre.trim(), equipo: nueva.equipo.trim(), correo: nueva.correo.trim() }]), "No se pudo agregar a la persona.");
    if (ok) setNueva({ nombre: "", equipo: "", correo: "" });
  };
  const quitar = (id: string) => correr(() => apiGuardarListaDePrueba(campaignId, l.personas.filter((p) => p.id !== id).map(sinDatos)), "No se pudo quitar a la persona.");
  const incluir = (id: string, si: boolean) => {
    const excluidos = l.personas.filter((p) => (p.id === id ? !si : !p.incluida)).map((p) => p.id);
    return correr(() => apiIncluirEnPrueba(campaignId, excluidos), "No se pudo cambiar quién recibe la prueba.");
  };
  const preparar = () => correr(() => apiPrepararPruebaReal({
    campaign_id: campaignId, send_id: envioElegido, list_id: mailchimp.listId,
    from_name: mailchimp.remitente.from_name, reply_to: mailchimp.remitente.reply_to,
  }), "No se pudo preparar la prueba en Mailchimp.");

  const columnas: PulsoTableColumna<PersonaDePrueba>[] = [
    { id: "nombre", encabezado: "Persona", ancho: 145, valor: (p) => p.nombre,
      celda: (p) => (p.en_lista
        ? <span className="rec-pru-persona">{p.nombre}<span className="rec-pru-en-lista">También está en la lista de {p.en_lista}</span></span>
        : p.nombre) },
    { id: "equipo", encabezado: "Equipo", ancho: 68, celda: (p) => p.equipo || "Sin equipo", valor: (p) => p.equipo },
    { id: "correo", encabezado: "Correo", ancho: 190, celda: (p) => p.correo, valor: (p) => p.correo },
    {
      id: "incluida", encabezado: "Recibe", ancho: 64,
      celda: (p) => <PulsoSwitch size="sm" checked={p.incluida} disabled={ocupado} onCheckedChange={(v) => { void incluir(p.id, v); }} ariaLabel={`${p.nombre} recibe la prueba`} />,
    },
    {
      id: "quitar", encabezado: "Quitar", ancho: 66,
      celda: (p) => (
        <PulsoButton className="rec-pru-quitar" variant="ghost" size="sm" disabled={ocupado} aria-label={`Quitar a ${p.nombre} de la lista`} title="Quitar de la lista" onClick={() => { void quitar(p.id); }}>
          <X size={14} aria-hidden />
        </PulsoButton>
      ),
    },
  ];

  return (
    <div className="rec-pru-mesa">
    <div className="rec-apr-columna">
    <Panel
      className="rec-pru"
      title={<><Users size={16} aria-hidden /> Personas de la prueba</>}
      // Sin personas la tabla ya lo dice; "0 de 0" no agrega nada.
      actions={l.personas.length ? <EstadoChip label={`${formatoConteo(l.incluidas)} de ${formatoConteoDe(l.personas.length, "persona")} en esta campaña`} tone="neutral" /> : null}
      data-qa-geometry-group="material-campo/correo/revision/prueba"
      data-qa-geometry-contract="intrinsic"
    >
      <PulsoTable
        ariaLabel="Personas de la lista de prueba"
        densidad="compacta"
        columnas={columnas}
        filas={l.personas}
        idDeFila={(p) => p.id}
        vacio={<p className="rec-pru-nota">Sin personas todavía. La lista es del estudio: la usan todas sus campañas de correo.</p>}
      />
      <div className="rec-pru-agregar" role="group" aria-label="Agregar una persona">
        <PulsoInput size="sm" aria-label="Nombre" placeholder="Nombre o cargo" maxLength={80} value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} />
        <PulsoInput size="sm" aria-label="Equipo" placeholder="Equipo" maxLength={40} value={nueva.equipo} onChange={(e) => setNueva({ ...nueva, equipo: e.target.value })} />
        <PulsoInput size="sm" type="email" aria-label="Correo" placeholder="Correo" value={nueva.correo} onChange={(e) => setNueva({ ...nueva, correo: e.target.value })} />
        <PulsoButton variant="secondary" size="sm" disabled={ocupado || !nuevaValida} onClick={() => { void agregar(); }}>
          <Plus size={14} aria-hidden /> Agregar
        </PulsoButton>
      </div>
      <div className="rec-pru-preparar">
        <div className="rec-pru-envio">
          <span className="rec-pru-rotulo">Envío</span>
          <PulsoSelect size="sm" ariaLabel="Envío de la prueba" value={envioElegido} onValueChange={setEnvio} options={l.envios.map((e) => ({ value: e.send_id, label: e.label || e.send_id }))} />
        </div>
        {mailchimp.listo ? (
          <PulsoButton variant="primary" size="sm" disabled={ocupado || !l.incluidas} onClick={() => { void preparar(); }}>
            <Send size={14} aria-hidden /> Preparar prueba real
          </PulsoButton>
        ) : (
          <p className="rec-pru-nota">
            {!ruta.estado ? (ruta.error || "Leyendo la audiencia y el remitente del estudio.")
              : `Falta ${mailchimp.faltaAudiencia && mailchimp.faltaRemitente ? "elegir la audiencia de Mailchimp y completar el remitente" : mailchimp.faltaAudiencia ? "elegir la audiencia de Mailchimp" : "completar el remitente"}: se hace en Salida a campo, Envío por Mailchimp.`}{" "}
            {ruta.estado ? (
              <IrA href={hrefDeAudiencia(campaignId)} llegada={{ pasoDeLaRuta: mailchimp.faltaAudiencia ? "audiencia" : "remitente" }}>
                {mailchimp.faltaAudiencia ? "Elegir la audiencia" : "Completar el remitente"}
              </IrA>
            ) : null}
          </p>
        )}
      </div>
      <p className="rec-pru-nota">
        Reciben un envío real con su nombre y un enlace de prueba, con la etiqueta "{l.etiqueta}" en la audiencia. Las respuestas con ese enlace no son de ningún contacto.
        {l.personas.some((p) => p.incluida && p.en_lista) ? " Quien también está en una lista del estudio recibe su enlace verdadero: su respuesta cuenta." : ""}
      </p>
      {l.borrador ? (
        <p className="rec-pru-listo" role="status">
          Borrador de prueba listo para {l.borrador.recipient_count ?? l.incluidas} {(l.borrador.recipient_count ?? l.incluidas) === 1 ? "persona" : "personas"}: se envía desde Mailchimp.{" "}
          <a href={l.borrador.edit_url} target="_blank" rel="noreferrer">Abrir en Mailchimp</a>
        </p>
      ) : l.ultima ? (
        <p className="rec-pru-nota">
          Última prueba: {l.ultima.envio || "envío"}, {fechaDelHito(l.ultima.fecha)}, para {l.ultima.personas} {l.ultima.personas === 1 ? "persona" : "personas"}.
          {l.ultima.edit_url ? <> <a href={l.ultima.edit_url} target="_blank" rel="noreferrer">Abrir en Mailchimp</a></> : null}
        </p>
      ) : null}
      {falla ? <p className="rec-pru-falla" role="alert">{falla}</p> : null}
    </Panel>
    <BandejaDeEntrada campaignId={campaignId} sendId={envioElegido || null} remitente={ruta.estado?.remitente.from_name ?? null} leyendo={!rutaLeida} conEnlace={false} />
    </div>
    {/* Revamp 2026-12-08: lo que recibe la lista de prueba, a la vista. Pinta el envío elegido (2026-12-10): un
        recordatorio llega con su asunto y su apertura, no con los de la invitación. */}
    <PreviaDelCorreoGuardado
      campaignId={campaignId}
      sendId={envioElegido || null}
      avisos={fechasTrasElCierre(ruta.estado, envioElegido || null)}
      titulo={`El correo que recibe la lista${envioRotulo ? `: ${envioRotulo}` : ""}`}
    />
    </div>
  );
}
