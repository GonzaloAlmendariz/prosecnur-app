import { formatoConteo } from "../../../../../lib/formatoNumero";
import type { CasoEnLaHoja, ConflictoDeEnlace } from "./discrepanciasModel";
import * as formatoFecha from "../../../../../lib/formatoFecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";
import { Fecha } from "../../../../../components/Fecha";

const MOTIVO: Record<ConflictoDeEnlace["motivo"], string> = {
  "otro-caso": "Otro caso de la hoja",
  "fuera-de-la-hoja": "Fuera de la hoja",
};

/** "2026-11-10T16:50:18" a "10/11 16:50": el día y la hora del envío en una línea. */
function fechaHora(valor: string) {
  return formatoFecha.fechaYHora(valor) || valor || SIN_CIFRA;
}

function EnLaHoja({ codigo, caso }: { codigo: string; caso: CasoEnLaHoja | null }) {
  return (
    <>
      <b className="mon-dsc-enlace-codigo">{codigo || "—"}</b>
      <small className="mon-dsc-una-linea" title={caso?.responsable ? `${caso.status || "Sin status"} en la hoja, de ${caso.responsable}` : undefined}>
        {caso ? `${caso.status || "Sin status"} en la hoja` : "No está en la hoja"}
      </small>
    </>
  );
}

/**
 * Control › Discrepancias, grupo propio: envíos de la plataforma abiertos con
 * el enlace de un caso y con el código de otro escrito a mano. Cada fila pone
 * lado a lado lo que la hoja dice de los dos códigos; el supervisor decide
 * cuál es el caso real y corrige el envío en la plataforma.
 */
export function ConflictosDeEnlace({ conflictos }: { conflictos: readonly ConflictoDeEnlace[] }) {
  if (!conflictos.length) return null;
  return (
    <section className="mon-ctl-panel mon-dsc-enlace" aria-label="Enlace con otro código escrito">
      <header className="mon-ctl-panel-cabecera">
        <b>Enlace con otro código escrito</b>
        <span>{formatoConteo(conflictos.length)} {conflictos.length === 1 ? "envío" : "envíos"}</span>
      </header>
      <div className="mon-ctl-tabla-marco">
        <table className="mon-ctl-tabla mon-dsc-tabla">
          <colgroup>
            <col className="is-codigo-hoja" />
            <col className="is-codigo-hoja" />
            <col />
            <col />
            <col className="is-envio" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" title="El código del caso cuyo enlace se abrió">Enlace abierto</th>
              <th scope="col" title="El código que se escribió en la encuesta">Código escrito</th>
              <th scope="col">Motivo</th>
              <th scope="col" title="Responsable en la hoja del caso del enlace y, debajo, el operador del envío si es otro">Responsable</th>
              <th scope="col">Envío</th>
            </tr>
          </thead>
          <tbody>
            {conflictos.map((item) => (
              <tr key={`${item.codigoDelEnlace}-${item.codigoEscrito}-${item.fecha}`}>
                <th scope="row" className="mon-dsc-quien"><EnLaHoja codigo={item.codigoDelEnlace} caso={item.delEnlace} /></th>
                <td className="mon-dsc-quien"><EnLaHoja codigo={item.codigoEscrito} caso={item.escrito} /></td>
                <td className="mon-dsc-una-linea" title={`El enlace es de ${item.codigoDelEnlace} y en la encuesta se escribió ${item.codigoEscrito}`}>
                  {MOTIVO[item.motivo]}
                </td>
                <td className="mon-dsc-quien">
                  <span className="mon-dsc-una-linea">{item.delEnlace?.responsable || "—"}</span>
                  {/* Quién hizo el envío, solo si no es el responsable de la hoja. */}
                  {item.operador && item.operador !== item.delEnlace?.responsable ? (
                    <small className="mon-dsc-una-linea" title={`Usuario ${item.enumerador} en la plataforma`}>Operador: {item.operador}</small>
                  ) : null}
                </td>
                <td className="is-num"><Fecha valor={item.fecha}>{fechaHora(item.fecha)}</Fecha></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
