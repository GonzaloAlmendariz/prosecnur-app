// Traspaso a Monitoreo (ADR 0155 §3, prototipo aprobado del 01.12): la misma tabla en aulas, telefónica y
// territorial. Cuatro columnas, Insumo, Cómo le llega, Dónde lo lee y Estado, sobre una sola grilla: el
// contenedor declara las cuatro pistas y cada fila las hereda con `subgrid`, así cada columna arranca en el
// mismo x en todas las filas, pase lo que pase con el largo de los textos. Al pie, lo que Monitoreo conecta
// por su cuenta.
//
// Es una grilla con roles de tabla y no un `<table>`: PulsoTable (L28) deja una línea por celda y el prototipo
// pide dos (el insumo y su dato; el módulo y su lugar), sin recortar el dato.
//
// Contrato de Superficie: C1, el panel es la superficie y las filas se declaran como grupo intrínseco (cada una
// mide lo que su texto); C3, una campaña sin filas no llega aquí (cada tipo pinta antes su vacío); C4, la tabla
// no tiene scroll propio: el dueño del scroll es el panel de la sección.

import type { ReactNode } from "react";
import { Link, useInRouterContext } from "react-router-dom";

import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import type { MonitoreoModoId } from "../../../lib/navegacion/catalogos/monitoreo";
import { Activity, ArrowUpRight, CheckCircle2, Database, RefreshCw, Search, Table2 } from "../../../vendor/lucide-react";
import { destinoEnMonitoreo } from "./destinoEnMonitoreo";
import { COMO_LLEGA, ESTADOS_DEL_TRASPASO, rotuloDelEstado, type ComoLlega, type FilaDelTraspaso } from "./filasDelTraspaso";
import "./traspasoAMonitoreo.css";

const ICONO_DE_COMO: Readonly<Record<ComoLlega, typeof Table2>> = {
  toma: Table2,
  recibo: CheckCircle2,
  consulta: Search,
  vuelve: RefreshCw,
  lee: Database,
};

type Props = {
  filas: readonly FilaDelTraspaso[];
  /** El modo de Monitoreo que lee esta campaña: cada "Dónde lo lee" lleva a su pestaña en ese modo. */
  modo: MonitoreoModoId;
  /** Lo que Monitoreo conecta sin pasar por Material. */
  propio: ReactNode;
  /** La acción del panel: "Entregar a Monitoreo" en aulas, "Abrir Monitoreo" en los demás. */
  accion?: ReactNode;
  /** Lo que resuelve una fila con acción propia (hoy, ir a Accesos). */
  accionDeFila?: (fila: FilaDelTraspaso) => ReactNode;
  /** Un aviso que va bajo la tabla (el error de la entrega). */
  pie?: ReactNode;
};

export function TraspasoAMonitoreo({ filas, modo, propio, accion, accionDeFila, pie }: Props) {
  // Fuera de un router (un render suelto, una prueba de markup) el lugar queda como texto.
  const conRouter = useInRouterContext();
  return (
    <Panel
      className="rec-traspaso"
      title={<><Activity size={16} aria-hidden /> Traspaso a Monitoreo</>}
      hint="El avance, el control y las metas se ven en Monitoreo."
      actions={accion}
    >
      <div className="rec-traspaso-marco">
        <div
          className="rec-traspaso-tabla"
          role="table"
          aria-label="Traspaso a Monitoreo"
          data-qa-geometry-group="material-campo/traspaso"
          data-qa-geometry-contract="intrinsic"
        >
          <div className="rec-traspaso-fila rec-traspaso-cabeza" role="row">
            <span role="columnheader">Insumo</span>
            <span role="columnheader">Cómo le llega</span>
            <span role="columnheader">Dónde lo lee</span>
            <span role="columnheader">Estado</span>
          </div>
          {filas.map((fila) => {
            const Icono = ICONO_DE_COMO[fila.como];
            const accionPropia = fila.accion && accionDeFila ? accionDeFila(fila) : null;
            const estado = ESTADOS_DEL_TRASPASO[fila.estado];
            // La causa se lee sin pasar el puntero: va bajo el chip cuando el estado no es "Al día".
            const causaVisible = fila.estado !== "al-dia" && Boolean(fila.causa);
            const destino = conRouter ? destinoEnMonitoreo(modo, fila.donde) : null;
            return (
              <div key={fila.id} className="rec-traspaso-fila" role="row" data-fila={fila.id} data-estado={fila.estado}>
                <div role="rowheader" className="rec-traspaso-que">
                  <strong>{fila.que}</strong>
                  <span>{fila.detalle}</span>
                  {accionPropia ? <span className="rec-traspaso-accion">{accionPropia}</span> : null}
                </div>
                <div role="cell" className="rec-traspaso-como">
                  <Icono size={14} aria-hidden />
                  <span>{COMO_LLEGA[fila.como]}</span>
                </div>
                <div role="cell" className="rec-traspaso-donde">
                  <span className="rec-traspaso-modulo"><span aria-hidden />Monitoreo</span>
                  {destino ? (
                    <Link className="rec-traspaso-ir" to={destino} title={`Abrir Monitoreo › ${fila.donde.split(",")[0]}`}>
                      {fila.donde}<ArrowUpRight size={12} aria-hidden />
                    </Link>
                  ) : <span>{fila.donde}</span>}
                </div>
                <div role="cell" className="rec-traspaso-estado">
                  <EstadoChip label={rotuloDelEstado(fila)} tone={estado.tono} />
                  {causaVisible ? <span className="rec-traspaso-causa">{fila.causa}</span> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="rec-traspaso-propio">
        <strong>Monitoreo conecta por su cuenta</strong>
        <span>{propio}</span>
      </div>
      {pie}
    </Panel>
  );
}
