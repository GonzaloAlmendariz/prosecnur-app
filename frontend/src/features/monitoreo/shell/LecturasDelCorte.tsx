import type { ReactNode } from "react";
import { Popover } from "../../../components/Popover";
import type { LecturaDelCampo } from "../../../api/monitoreoLecturas";
import { formatoConteo } from "../../../lib/formatoNumero";
import { usePanelDireccionable, type PanelDeclarado } from "../../../lib/navegacion/paneles";
import { lecturasConCambio, textoDelCambio } from "./historialDeLecturas";

/** La lista de lecturas, direccionable como `panel=lecturas` desde cualquier sección del modo. */
export const PANEL_LECTURAS: PanelDeclarado = { id: "lecturas", label: "Lecturas del campo", clase: "popover" };

/** Cuántas lecturas muestra la lista: las más recientes. */
export const LECTURAS_A_LA_VISTA = 12;

const HORA_DE_LIMA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

/** "16/11 18:10", en hora de Lima como el resto de la barra. */
export function cuandoSeLeyo(iso: string): string {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? iso : HORA_DE_LIMA.format(fecha).replace(",", "");
}

/** La lista sin el disparador: una fila por lectura del modo, con lo que movió el avance. */
export function ListaDeLecturas({ lecturas, modo }: { lecturas: readonly LecturaDelCampo[]; modo: string }) {
  const delModo = lecturasConCambio(lecturas).filter((lectura) => lectura.modo === modo);
  const vista = delModo.slice(0, LECTURAS_A_LA_VISTA);
  return (
    <div className="mon-lecturas">
      <header className="mon-lecturas-cabecera">
        <b>Lecturas del campo</b>
        <span>{delModo.length === 1 ? "1 lectura" : `${formatoConteo(delModo.length)} lecturas`}</span>
      </header>
      {vista.length ? (
        <table className="mon-lecturas-tabla">
          <thead>
            <tr>
              <th scope="col">Leída</th>
              <th scope="col" className="is-num">Avance</th>
              <th scope="col" className="is-num">Cambio</th>
              <th scope="col" className="is-num">Por revisar</th>
            </tr>
          </thead>
          <tbody>
            {vista.map((lectura) => (
              <tr key={lectura.id || lectura.leidaEn}>
                <th scope="row" title={lectura.corte ? `Corte: ${lectura.corte}` : undefined}>{cuandoSeLeyo(lectura.leidaEn)}</th>
                <td className="is-num">
                  {formatoConteo(lectura.cuentan)}
                  {lectura.meta != null ? <span className="mon-lecturas-meta">{` de ${formatoConteo(lectura.meta)}`}</span> : null}
                </td>
                <td className={`is-num mon-lecturas-cambio${lectura.cambio ? (lectura.cambio > 0 ? " is-sube" : " is-baja") : ""}`}>
                  {lectura.cambio == null ? "Primera" : textoDelCambio(lectura.cambio)}
                </td>
                <td className="is-num">{lectura.porRevisar == null ? "" : formatoConteo(lectura.porRevisar)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mon-lecturas-sin-filas">
          Todavía no hay lecturas anotadas. Cada vez que se actualiza queda aquí, con lo que movió el avance.
        </p>
      )}
    </div>
  );
}

/** Corte de la barra como disparador de la lista de lecturas. */
export function CorteConLecturas({
  lecturas,
  modo,
  titulo,
  children,
}: {
  lecturas: readonly LecturaDelCampo[];
  modo: string;
  titulo: string;
  children: ReactNode;
}) {
  const panel = usePanelDireccionable(PANEL_LECTURAS);
  return (
    <Popover
      open={panel.abierto}
      onOpenChange={(abrir) => (abrir ? panel.abrir() : panel.cerrar())}
      side="bottom"
      align="end"
      maxWidth={420}
      ariaLabel="Lecturas del campo"
      trigger={(
        <button type="button" className="mon-modo-corte-boton" title={`${titulo}. Ver las lecturas`} aria-haspopup="dialog">
          {children}
        </button>
      )}
    >
      <ListaDeLecturas lecturas={lecturas} modo={modo} />
    </Popover>
  );
}
