import type { ReactNode } from "react";

import { EstadoChip } from "../../../../components/EstadoChip";
import { formatoDecimal } from "../../../../lib/formatoNumero";
import {
  fechaDelEnvio,
  duracionDeCaso,
  type CasoDeDuracion,
  type ModeloCalidadDuracion,
  type TiempoDeSeccion,
} from "./calidadDuracionModelo";

export const fmt = (n: number) => formatoDecimal(n, 0);
export const minutos = (n: number | null) => (n == null ? "sin dato" : `${formatoDecimal(n, 1)} min`);
export const claveDe = (caso: CasoDeDuracion) => caso.responseId || caso.caso;
/** La llave de cruce sin el tipo que le antepone el motor ("email:", "telefono:", "codigo:"); el valor completo va al título. */
export const codigoALaVista = (codigo: string | null | undefined) =>
  (codigo ?? "").replace(/^(email|telefono|codigo|nombre|response_id):/, "");
export const ROTULO_DE_ORIGEN = { auditoria: "Auditoría", inicio_fin: "Inicio y fin", "": "Sin dato" } as const;

/** "1 (3 h)", "2 (2 h 54 min)": cuántas veces se cerró el formulario y cuánto tiempo sumaron. */
export function pausasEnTexto(caso: CasoDeDuracion): string {
  const n = caso.pausas ?? 0;
  if (!n) return "Ninguna";
  return `${fmt(n)} (${duracionDeCaso(caso.pausasSegundos ?? 0)})`;
}

/**
 * La ficha de un caso corto, al lado de los casos de su responsable: la duración (activa o de inicio y fin), lo que
 * le falta para el umbral y, con auditoría, su tiempo en cada sección frente a la mediana del equipo.
 */
export function FichaDelCaso({ caso, modelo, umbral, accion }: {
  caso: CasoDeDuracion; modelo: ModeloCalidadDuracion; umbral: string; accion?: ReactNode;
}) {
  const faltan = Math.max(0, modelo.umbralSegundos - caso.segundos);
  const conAuditoria = caso.origen === "auditoria";
  return (
    <aside className="mon-cdur-ficha" aria-label={`Ficha del caso ${caso.caso || caso.responseId}`}>
      <header>
        <div>
          <h4 title={caso.caso || caso.responseId || undefined}>{codigoALaVista(caso.caso || caso.responseId) || "Sin código"}</h4>
          <p className="mon-cdur-ficha-sub">{caso.fecha ? `Envío ${fechaDelEnvio(caso.fecha, true)}` : "Sin fecha de envío"}</p>
        </div>
        {caso.clase === "corta" || caso.clase === "muy_corta"
          ? <EstadoChip label={`Menos de ${umbral}`} tone={caso.clase === "muy_corta" ? "danger" : "warn"} />
          : <EstadoChip label="10 % más corto" tone="neutral" />}
      </header>

      <div className="mon-cdur-ficha-cifra">
        <span>{conAuditoria ? "Duración activa" : modelo.conAuditoria ? "Duración, inicio y fin" : "Duración"}</span>
        <b>{duracionDeCaso(caso.segundos)}</b>
      </div>
      <dl>
        {conAuditoria && caso.inicioFinSegundos != null ? <div><dt>Inicio y fin</dt><dd>{duracionDeCaso(caso.inicioFinSegundos)}</dd></div> : null}
        {conAuditoria ? <div><dt>Pausas</dt><dd>{pausasEnTexto(caso)}</dd></div> : null}
        {faltan > 0 ? <div><dt>{`Le faltan para ${umbral}`}</dt><dd>{duracionDeCaso(faltan)}</dd></div> : null}
        {caso.desplazamientoM != null ? <div><dt>Desplazamiento en la entrevista</dt><dd>{`${fmt(caso.desplazamientoM)} m`}</dd></div> : null}
      </dl>

      {caso.secciones?.length ? <SeccionesDelCaso secciones={caso.secciones} modelo={modelo} /> : null}
      {caso.responseId ? <p className="mon-cdur-ficha-id" title={caso.responseId}>{`ID ${caso.responseId}`}</p> : null}
      {accion ? <div className="mon-cdur-ficha-accion">{accion}</div> : null}
    </aside>
  );
}

/** El caso tardó en la sección esta proporción de la mediana del equipo o menos: se marca. */
const MUCHO_MAS_CORTO = 0.7;

/**
 * El tiempo del caso en cada sección, en el orden en que las recorrió, al lado de la mediana del equipo en minutos y
 * segundos. El nombre ocupa hasta dos líneas; completo en el title.
 */
function SeccionesDelCaso({ secciones, modelo }: { secciones: TiempoDeSeccion[]; modelo: ModeloCalidadDuracion }) {
  const delEquipo = new Map(modelo.secciones.map((fila) => [fila.seccion, fila.medianaMinutos]));
  return (
    <div className="mon-cdur-ficha-secciones">
      <h5>Por sección</h5>
      <ul>
        <li className="is-cabecera" aria-hidden="true">
          <span />
          <span>Este caso</span>
          <span>Mediana del equipo</span>
        </li>
        {secciones.map((seccion, i) => {
          const equipo = delEquipo.get(seccion.seccion);
          const corto = equipo != null && equipo > 0 && seccion.segundos / 60 <= equipo * MUCHO_MAS_CORTO;
          return (
            <li key={`${seccion.seccion}-${i}`}>
              <span className="mon-cdur-ficha-seccion" title={seccion.seccion}>{seccion.seccion}</span>
              <span className={`mon-cdur-ficha-tiempo${corto ? " is-corto" : ""}`}>{duracionDeCaso(seccion.segundos)}</span>
              <span className="mon-cdur-ficha-equipo">{equipo != null ? duracionDeCaso(equipo * 60) : "sin dato"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
