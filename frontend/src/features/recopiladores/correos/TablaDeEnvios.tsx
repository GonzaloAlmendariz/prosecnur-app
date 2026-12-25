// Material de campo > Correo > Preparación > Envíos: los envíos de la campaña como tabla (propuesta M3 del
// diagnóstico del correo, 2026-12-10). Una fila por envío con su fecha, a quién va, a cuántas personas llega hoy
// (R4), su estado en un solo vocabulario (R3) y lo que le falta para salir, cada cosa con un enlace a la etapa donde
// se resuelve. Al elegir una fila, su detalle se edita al lado (`envios/DetalleDeEnvio`). Debajo, cuándo se leyó por
// última vez quién respondió y el botón para volver a leerlo (D3, decisión de Gonzalo del 2026-12-10).
//
// Contrato de Superficie: C1, panel intrínseco "Envíos de la campaña"; C2, columnas de ancho declarado y la de lo que
// falta crece hacia abajo sin mover a las demás; C3, sin envíos el vacío vive en el panel; C4, la tabla se desplaza
// de lado dentro de su marco en ventanas angostas.

import { useNavigate } from "react-router-dom";

import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaConHora } from "../../../lib/formatoFecha";
import { AlertTriangle, CalendarDays, Plus, RefreshCw, Send } from "../../../vendor/lucide-react";
import type { FaltaDelEnvio, LecturaDelEnvio } from "./estadoDelEnvio";
import { cuantoFalta, fechaCorta } from "./modeloCalendarioDeEnvios";
import { MAX_ENVIOS, aQuienVa } from "./modeloEnvios";
import { paraActualizar, useQuienRespondioAlDia } from "./useQuienRespondioAlDia";
import "./tablaDeEnvios.css";

/** Dónde se resuelve lo que falta (la fecha se pone aquí mismo), y el panel Envíos del editor. */
export type HrefsDeEnvios = Readonly<Record<Exclude<FaltaDelEnvio["clave"], "fecha"> | "respuestas" | "editor", string>>;

type Props = {
  /** La lectura de la campaña; `null` mientras se lee o si no se pudo leer: los envíos se ven sin su estado. */
  estado: EstadoDeLaRuta | null;
  filas: readonly EnvioDeLaRuta[];
  lecturas: ReadonlyMap<string, LecturaDelEnvio>;
  /** El día en que salió cada envío que ya salió. */
  salidas: ReadonlyMap<string, string>;
  hoy: string;
  hrefs: HrefsDeEnvios;
  elegido: string;
  onElegir: (sendId: string) => void;
  onAgregar: () => void;
  onPlan: () => void;
  /** Volver a leer el estado de la campaña (tras actualizar quién respondió). */
  onReleer: () => void;
};

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function TablaDeEnvios({ estado, filas, lecturas, salidas, hoy, hrefs, elegido, onElegir, onAgregar, onPlan, onReleer }: Props) {
  const navigate = useNavigate();
  const al = useQuienRespondioAlDia(estado, onReleer);
  const mailchimp = estado?.plataforma !== "surveymonkey";
  const para = estado ? paraActualizar(estado) : null;
  const leido = estado?.contactos.leido_en;
  // Quién respondió importa mientras quede un recordatorio por salir.
  const porSalir = filas.some((s) => s.kind === "recordatorio" && !salidas.has(s.send_id));
  // Con todos los envíos enviados no queda a quién llegar ni nada pendiente: las dos columnas salen.
  const alguno = filas.some((s) => !salidas.has(s.send_id));
  const completa = filas.length >= MAX_ENVIOS;

  const lectura = estado && para && porSalir && mailchimp ? (
    <p className="rec-tabenv-lectura">
      <span className="rec-tabenv-lectura-texto">
        Quién respondió: {leido ? `leído ${fechaConHora(leido)}` : "nunca se leyó"}
      </span>
      {para.puede ? (
        <PulsoButton variant="secondary" size="sm" disabled={al.actualizando} onClick={() => void al.actualizar()}>
          <RefreshCw size={14} aria-hidden /> {al.actualizando ? "Leyendo" : "Actualizar"}
        </PulsoButton>
      ) : (
        <PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefs.respuestas)} title={para.motivo}>
          Elegir la encuesta
        </PulsoButton>
      )}
    </p>
  ) : null;

  const plataforma = mailchimp ? "mailchimp" : "surveymonkey";
  const columnas: PulsoTableColumna<EnvioDeLaRuta>[] = [
    {
      id: "envio", encabezado: "Envío", ancho: 155,
      celda: (s) => <span className="rec-tabenv-nombre"><b>{s.label}</b><span className="rec-tabenv-suave">{aQuienVa(s, plataforma)}</span></span>,
    },
    {
      id: "fecha", encabezado: "Fecha", ancho: 105,
      celda: (s) => {
        const salio = salidas.get(s.send_id);
        if (salio) return fechaCorta(salio);
        if (!ES_FECHA.test(s.date)) return <span className="rec-tabenv-suave">Sin fecha</span>;
        return (
          <span className="rec-tabenv-nombre">
            {fechaCorta(s.date)}{salio === undefined ? <span className="rec-tabenv-suave">{cuantoFalta(s.date, hoy)}</span> : null}
          </span>
        );
      },
    },
    ...(alguno ? [{
      id: "llega", encabezado: "Llega a", ancho: 100, tipo: "cifra" as const,
      // La cifra es la de hoy: para un envío que ya salió diría a cuántos llegaría ahora, no a cuántos llegó.
      celda: (s: EnvioDeLaRuta) => (salidas.has(s.send_id) ? null : <span className={s.llega_a.personas == null ? "rec-tabenv-suave" : undefined}>{lecturas.get(s.send_id)?.llegaA ?? ""}</span>),
    }] : []),
    {
      id: "estado", encabezado: "Estado", ancho: 175,
      celda: (s) => {
        const l = lecturas.get(s.send_id);
        if (l) return <EstadoChip label={l.rotulo} tone={l.tono} />;
        // Un recordatorio recién agregado se está guardando; su estado llega con la lectura siguiente.
        return estado ? <span className="rec-tabenv-suave">Leyendo</span> : null;
      },
    },
    ...(alguno || estado?.ingresos ? [{
      id: "falta", encabezado: "Pendientes", ancho: 230,
      celda: (s: EnvioDeLaRuta) => {
        const l = lecturas.get(s.send_id) ?? null;
        if (!l) return null;
        if (salidas.has(s.send_id)) {
          // De un envío que ya salió solo queda pendiente quien entró después a la lista.
          const a = l.avisos.find((x) => x.clave === "ingresos");
          return a ? (
            <ul className="rec-tabenv-falta">
              <li className="is-aviso"><AlertTriangle size={13} aria-hidden /> {a.texto}</li>
              <li><a href={hrefs.borrador} onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); navigate(hrefs.borrador); }}>Crear su invitación</a></li>
            </ul>
          ) : null;
        }
        if (!l.falta.length && !l.avisos.length) return <span className="rec-tabenv-suave">Ninguno</span>;
        return (
          <ul className="rec-tabenv-falta">
            {l.avisos.map((a) => (
              <li key={a.clave} className="is-aviso"><AlertTriangle size={13} aria-hidden /> {a.texto}</li>
            ))}
            {l.falta.map((f) => {
              const href = f.clave === "fecha" ? null : hrefs[f.clave];
              return (
                <li key={f.clave}>
                  {href === null ? f.texto : <a href={href} onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); navigate(href); }}>{f.texto}</a>}
                </li>
              );
            })}
          </ul>
        );
      },
    }] : []),
  ];

  return (
    <Panel
      className="rec-tabenv"
      aria-label="Envíos de la campaña"
      title={<><Send size={16} aria-hidden /> Envíos de la campaña</>}
      actions={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={onPlan}><CalendarDays size={14} aria-hidden /> Plan de envíos</PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={completa} title={completa ? `Una campaña tiene hasta ${MAX_ENVIOS} envíos` : undefined} onClick={onAgregar}>
            <Plus size={14} aria-hidden /> Agregar recordatorio
          </PulsoButton>
        </>
      )}
      data-qa-geometry-member
    >
      {al.error ? <p className="rec-tabenv-error" role="alert">{al.error}</p> : null}
      {al.aviso ? <p className="rec-tabenv-aviso" role="status">{al.aviso}</p> : null}
      <PulsoTable<EnvioDeLaRuta>
        columnas={columnas}
        filas={filas}
        idDeFila={(s) => s.send_id}
        ariaLabel="Envíos de la campaña"
        densidad="compacta"
        seleccionada={elegido}
        onSeleccionar={onElegir}
        vacio="La campaña no tiene envíos."
      />
      {lectura}
    </Panel>
  );
}
