import { fmt } from "../formato";
import { pctConEspacio } from "../../../core/formatoComun";
import { BarraAlCierre, RitmoAlCierreCelda } from "./AvanceAlCierre";
import type { CuotasFaltante } from "./cuotasFaltanteModel";
import { fechaCorta } from "./cuotasFaltanteModel";
import { sufijoDeOrigen } from "./origenDeEfectivas";
import type { RitmoAlCierre, VentanaDeCampo } from "./ritmoAlCierre";

/**
 * Avance › Cuotas con meta única (`metaUnica.ts`): el estudio no reparte por
 * categorías, así que la tabla de una fila más su Total se reduce a una ficha
 * con las mismas columnas y la misma escala, sin la columna de categoría.
 * Las cifras son las del total del modelo, las mismas de la barra del modo.
 */
export function FichaDeMetaUnica({
  total,
  origen,
  tope,
  ventana,
  ritmo,
  proyeccion,
  conCumplio,
}: {
  total: CuotasFaltante["total"];
  origen: CuotasFaltante["origen"];
  tope: number;
  ventana: VentanaDeCampo | null;
  ritmo: RitmoAlCierre;
  proyeccion: number | null;
  conCumplio: boolean;
}) {
  return (
    <div role="table" aria-label="Avance de la meta" className="mon-tel-cuotas-tabla">
      <div role="row" className="mon-tel-cuotas-fila is-cabecera">
        <span role="columnheader" className="is-num">Faltan</span>
        <span role="columnheader">Efectivas{sufijoDeOrigen(origen)} y meta</span>
        <span role="columnheader" className="is-num">Efect. / meta</span>
        <span role="columnheader" className="is-num">%</span>
        <span role="columnheader">{ventana ? `Ritmo al ${fechaCorta(ventana.cierre)}` : "Ritmo al cierre"}</span>
        {conCumplio ? <span role="columnheader" className="is-num">Cumplió</span> : null}
        <span role="columnheader" className="is-num">Sin llamar</span>
      </div>
      <div role="rowgroup" className="mon-tel-cuotas-cuerpo">
        <div role="row" className="mon-tel-cuotas-fila">
          <span role="cell" className={`mon-tel-cuotas-faltan is-num${total.faltan ? " is-falta" : total.faltan === 0 ? " is-cumple" : ""}`}>
            {total.faltan == null ? "—" : fmt(total.faltan)}
          </span>
          <span role="cell" className="mon-tel-cuotas-total-barra">
            <BarraAlCierre pct={total.pct} tope={tope} ventana={ventana} conRotulo={false} />
            {ventana ? (
              <small className="mon-tel-cuotas-rango">{`Campo del ${fechaCorta(ventana.inicio)} al ${fechaCorta(ventana.cierre)}`}</small>
            ) : null}
          </span>
          <span role="cell" className="mon-tel-cuotas-sobre is-num">
            <b>{fmt(total.efectivasDeMetas)}</b>
            <span> / {total.meta == null ? "—" : fmt(total.meta)}</span>
          </span>
          <span role="cell" className={`mon-tel-cuotas-pct is-num is-total${total.faltan === 0 ? " is-cumple" : ""}`}>{pctConEspacio(total.pct)}</span>
          <span role="cell">
            <RitmoAlCierreCelda ventana={ventana} ritmo={ritmo} proyeccion={proyeccion} />
          </span>
          {conCumplio ? <span role="cell" className="is-num">{total.cumplio ?? "—"}</span> : null}
          <span role="cell" className="is-num">{fmt(total.sinLlamar)}</span>
        </div>
      </div>
    </div>
  );
}
