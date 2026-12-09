import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Loader2, Plus, RefreshCw, Save, Upload } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { apiSupervisionLeerResultados, apiSupervisionNuevaRonda, type RondaDeSupervisionApi } from "../../../../../api/monitoreoTelefonico";
import type { MonitoreoState } from "../../../../../api/client";
import type { PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { pctConEspacio } from "../../../core/formatoComun";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { mensajeDeError, type FilaDeRonda } from "./rondasModel";
import { formatoConteo } from "../../../../../lib/formatoNumero";

export const PANEL_NUEVA_RONDA: PanelDeclarado = { id: "nueva-ronda", label: "Nueva ronda", clase: "dialogo" };
export const PANEL_PUBLICAR_RONDA: PanelDeclarado = { id: "publicar-ronda", label: "Publicar ronda", clase: "dialogo" };

function n(valor: number) {
  return formatoConteo(valor);
}

function fecha(iso: string) {
  if (!iso) return "";
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? iso : t.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** "30 %" o "12.5 %": el porcentaje declarado de la ronda. */
function porcentajeDeRonda(valor: number) {
  return Number.isInteger(valor) ? `${n(valor)} %` : pctConEspacio(valor);
}

/**
 * Los datos de una ronda, en piezas que no se parten por dentro. Una ronda
 * dirigida dice cuántos casos entraron por sospecha y cuántos al azar, y sobre
 * cuántas efectivas nuevas se calculó el porcentaje; la al azar, como siempre.
 */
export function datosDeRonda(ronda: FilaDeRonda): string[] {
  if (ronda.seleccion === "dirigida") {
    const m = ronda.porMotivo;
    const sospecha = m.corta + m.efectiva_sin_envio + m.marcado + m.sospecha;
    return [
      `${sospecha ? n(sospecha) : "Ninguno"} por sospecha y ${n(m.aleatorio)} al azar`,
      ...(ronda.porcentaje != null ? [`${porcentajeDeRonda(ronda.porcentaje)} de ${n(ronda.universo)} efectivas nuevas`] : []),
      ...(ronda.generadaEl ? [fecha(ronda.generadaEl)] : []),
    ];
  }
  return [
    `${n(ronda.casos)} casos${ronda.agregados ? ` (${n(ronda.agregados)} a mano)` : ""}`,
    ronda.porcentaje != null ? `${pctConEspacio(ronda.porcentaje)} de ${n(ronda.universo)} únicos por código` : `de ${n(ronda.universo)} únicos por código`,
    ...(ronda.generadaEl ? [fecha(ronda.generadaEl)] : []),
  ];
}

/**
 * Las rondas de supervisión, numeradas, con su estado (guardada, publicada y
 * en qué pestaña). La elegida filtra el reparto y los casos. «Nueva ronda» y
 * «Publicar en el Sheets» abren sus diálogos; la Ronda 1 de un proyecto
 * anterior a las rondas se ofrece guardar tal cual.
 */
export function RondasDeSupervision({
  rondas,
  actual,
  proxima,
  nuevas,
  pendientes = false,
  onElegir,
  onNueva,
  onGuardada,
  hojaConectada = false,
  avisos = [],
}: {
  rondas: readonly FilaDeRonda[];
  actual: number | null;
  proxima: number;
  nuevas: number | null;
  /** Hay sospechosos o marcados que ninguna ronda llevó: la siguiente se puede armar aunque no haya efectivas nuevas. */
  pendientes?: boolean;
  onElegir: (numero: number) => void;
  onNueva: () => void;
  /** Ya no se usa: la base de supervisión la arma Material (ADR 0125 A3). */
  onPublicar?: (numero: number) => void;
  /** `state` null: el motor no lo rearmó y la vista lo pide detrás. */
  onGuardada: (rondas: RondaDeSupervisionApi[], state: MonitoreoState | null) => void;
  /** Hay hoja de supervisión conectada: se pueden leer los resultados de sus pestañas. */
  hojaConectada?: boolean;
  /** Avisos de la hoja (una ronda publicada cuya pestaña se borró). */
  avisos?: readonly string[];
}) {
  const [envio, setEnvio] = useState<{ guardando: boolean; error: string }>({ guardando: false, error: "" });
  const [lectura, setLectura] = useState<{ leyendo: boolean; recibo: string; avisos: readonly string[] | null }>({ leyendo: false, recibo: "", avisos: null });
  const sinGuardar = rondas.find((ronda) => !ronda.guardada) ?? null;
  const publicadas = rondas.filter((ronda) => ronda.publicadaEn).length;
  const avisosVisibles = lectura.avisos ?? avisos;
  // Sin efectivas nuevas ni sospechosos pendientes la ronda quedaría vacía: el
  // motor responde E_MONITOREO_SUPERVISION_SIN_NUEVAS. El botón se apaga y dice por qué.
  const sinNuevas = !sinGuardar && nuevas === 0 && !pendientes && rondas.some((ronda) => ronda.guardada);
  const motivoId = "mon-sup-rondas-motivo";

  const leerResultados = async () => {
    setLectura({ leyendo: true, recibo: "", avisos: lectura.avisos });
    setEnvio({ guardando: false, error: "" });
    try {
      const resultado = await apiSupervisionLeerResultados();
      onGuardada(resultado.rondas, resultado.state);
      setLectura({
        leyendo: false,
        recibo: resultado.leidas === 1 ? "Se leyó 1 pestaña." : `Se leyeron ${n(resultado.leidas)} pestañas.`,
        avisos: resultado.avisos,
      });
    } catch (error) {
      setLectura({ leyendo: false, recibo: "", avisos: lectura.avisos });
      setEnvio({ guardando: false, error: mensajeDeError(error) });
    }
  };

  const guardarTalCual = async () => {
    setEnvio({ guardando: true, error: "" });
    try {
      const resultado = await apiSupervisionNuevaRonda({ talCual: true });
      onGuardada(resultado.rondas, resultado.state);
      setEnvio({ guardando: false, error: "" });
    } catch (error) {
      setEnvio({ guardando: false, error: mensajeDeError(error) });
    }
  };

  return (
    <section className="mon-ctl-panel mon-sup-rondas" aria-label="Rondas de supervisión">
      {/* §2a-bis: el rótulo de la pestaña encabeza la primera tarjeta, con las acciones a la derecha. */}
      <header className="mon-ctl-panel-cabecera mon-sup-rondas-cabecera">
        <RotuloDePestana />
        <span className="mon-sup-rondas-titulo">
          <b>Rondas</b>
          <span id={motivoId}>
            {sinNuevas
              ? "Sin efectivas nuevas desde la última ronda: la siguiente se habilita cuando entren más"
              : nuevas === 0 && pendientes ? "Sin efectivas nuevas; quedan sospechosos sin supervisar"
              : nuevas != null ? `${n(nuevas)} efectivas nuevas desde la última` : ""}
          </span>
        </span>
        <span className="mon-sup-rondas-acciones">
          {hojaConectada && publicadas ? (
            <button type="button" className="mon-insumos-boton" disabled={lectura.leyendo} onClick={() => { void leerResultados(); }} title='Lee las pestañas "Ronda N" de la hoja de supervisión, sin escribir nada'>
              {lectura.leyendo ? <Loader2 size={14} className="pulso-spin" /> : <RefreshCw size={14} />}
              <span>{lectura.leyendo ? "Leyendo…" : "Leer resultados"}</span>
            </button>
          ) : null}
          <button
            type="button"
            className="mon-insumos-boton is-primario"
            onClick={onNueva}
            disabled={Boolean(sinGuardar) || sinNuevas}
            aria-describedby={sinNuevas ? motivoId : undefined}
            title={sinNuevas ? "No hay efectivas nuevas desde la última ronda" : undefined}
          >
            <Plus size={14} /> Nueva ronda
          </button>
        </span>
      </header>
      {sinGuardar ? (
        <div className="mon-sup-migracion">
          <NotaDelModo tono="aviso">
            <span title="Es la selección aleatoria de antes, sobre todas las efectivas. Guárdala tal cual para numerar las siguientes.">
              La Ronda {n(sinGuardar.numero)} no está guardada
            </span>
          </NotaDelModo>
          <button type="button" className="mon-insumos-boton" disabled={envio.guardando} onClick={() => { void guardarTalCual(); }}>
            {envio.guardando ? <Loader2 size={14} className="pulso-spin" /> : <Save size={14} />}
            <span>Guardar la Ronda {n(sinGuardar.numero)} tal cual</span>
          </button>
        </div>
      ) : null}
      {envio.error ? <NotaDelModo tono="error" estado className="mon-sup-migracion">{envio.error}</NotaDelModo> : null}
      {lectura.recibo ? <NotaDelModo tono="info" estado className="mon-sup-migracion">{lectura.recibo}</NotaDelModo> : null}
      {avisosVisibles.map((aviso) => <NotaDelModo key={aviso} tono="aviso" className="mon-sup-migracion">{aviso}</NotaDelModo>)}
      {rondas.length ? (
        <ul className="mon-sup-lista-rondas">
          {rondas.map((ronda) => (
            <li key={ronda.numero} className={rondas.length > 1 && ronda.numero === actual ? "is-activa" : undefined}>
              <button
                type="button"
                className="mon-sup-ronda"
                aria-pressed={ronda.numero === actual}
                // N47: la semilla repite la selección aleatoria; es un detalle, no un dato de la tarjeta.
                title={ronda.semilla != null ? `Semilla de la selección aleatoria: ${ronda.semilla}` : undefined}
                onClick={() => onElegir(ronda.numero)}
              >
                <strong>Ronda {n(ronda.numero)}{ronda.guardada ? "" : " sin guardar"}</strong>
                {/* Cada dato en su pieza: la línea se parte ENTRE datos y no se
                  * sale de la tarjeta (Gonzalo, 2026-10-27: «semilla 2026…»
                  * cruzaba el borde con la fecha de la ronda guardada). */}
                <small className="mon-sup-ronda-datos">
                  {datosDeRonda(ronda).map((dato) => <span key={dato}>{dato}</span>)}
                </small>
                <em className={ronda.lectura === "pestana_borrada" ? "is-borrada" : ronda.publicadaEn ? "is-publicada" : ronda.guardada ? "is-guardada" : "is-pendiente"}>
                  {ronda.lectura === "pestana_borrada"
                    ? `La pestaña "${ronda.publicadaEn}" ya no está`
                    : ronda.publicadaEn ? `Publicada en "${ronda.publicadaEn}"` : ronda.guardada ? "Guardada" : "Sin guardar"}
                </em>
                {ronda.lectura === "leida" && ronda.leidaEl ? <small className="mon-sup-ronda-lectura">Resultados leídos el {fecha(ronda.leidaEl)}</small> : null}
              </button>
              {/* ADR 0125 A3: la base de supervisión la arma Material por lote, en su
                  propio documento; Monitoreo lee los resultados de ahí. */}
              {ronda.guardada && !ronda.publicadaEn ? (
                <Link className="mon-insumos-boton" to={`/material-campo?modo=supervision&campana=supervision.ronda-${ronda.numero}`}>
                  <ExternalLink size={13} /> Armar la base en Material
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EstadoVacio icono={<RefreshCw size={15} />} titulo="Todavía no hay rondas" descripcion={`La primera sale de todas las efectivas; la Ronda ${n(proxima)} se genera con "Nueva ronda".`} />
      )}
    </section>
  );
}
