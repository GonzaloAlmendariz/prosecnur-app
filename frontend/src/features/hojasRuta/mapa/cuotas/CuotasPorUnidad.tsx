import type { VistaCuotas } from "../../../../api/cuotasDimensiones";
import { Alert } from "../../../../components/Alert";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { rotuloCelda } from "./modeloDimensiones";
import { fichasPorUnidad, fraseEstrato, fraseFichas, fraseMetas, nombreDestino, nombreUnidad, unidadDeFicha } from "./vistaCuotas";
import "./cuotasVista.css";

/** Los avisos del motor (`W_*`) con su causa, tal como los escribe R. */
export function AvisosCuotas({ vista }: { vista: VistaCuotas }) {
  if (!vista.avisos.length) return null;
  return (
    <Alert kind="warn">
      <ul className="hr-cuv-avisos">
        {vista.avisos.map((a, i) => <li key={`${a.codigo}-${i}`}>{a.mensaje}</li>)}
      </ul>
    </Alert>
  );
}

/**
 * La cuota de cada unidad (zona o sede) en el inspector de Entrega: sus celdas con el rótulo del catálogo y, si el
 * campo va en fichas, cuántas lleva y qué encuestas cubre. El detalle de cada ficha se abre por unidad.
 */
export function CuotasPorUnidad({ vista }: { vista: VistaCuotas }) {
  const fichas = fichasPorUnidad(vista);
  return (
    <ul className="hr-cuv-unidades" data-qa-geometry-group="hr-cuotas-por-unidad" data-qa-geometry-contract="intrinsic">
      {vista.unidades.map((u) => {
        const f = fichas.get(u.id);
        const propias = vista.fichas.filter((x) => unidadDeFicha(vista, x) === u.id);
        return (
          <li key={`${u.tipo}-${u.id}`} className="hr-cuv-unidad">
            <div className="hr-cuv-unidad-cab">
              <b>{nombreUnidad(u)}</b>
              <span>{`${formatoConteo(u.n)} ${u.n === 1 ? "encuesta" : "encuestas"}`}</span>
            </div>
            {u.tipo === "sede" ? <small className="hr-cuv-zonas">{u.zonas.map((z) => nombreDestino(vista, z)).join(", ")}</small> : null}
            <dl className="hr-cuv-celdas">
              {u.cuotas.map((q, i) => (
                <div key={i}>
                  <dt>{rotuloCelda(q.celda, vista.dimensiones)}</dt>
                  <dd>{formatoConteo(q.n)}</dd>
                </div>
              ))}
            </dl>
            {f ? (
              <details className="hr-cuv-fichas">
                <summary>
                  <span>{fraseFichas(f)}</span>
                  <small>{`Encuestas ${formatoConteo(f.desde)} a ${formatoConteo(f.hasta)}`}</small>
                </summary>
                <ol>
                  {propias.map((x) => (
                    <li key={x.ump}>
                      <b>{`Ficha ${x.ump}`}</b>
                      <span>{nombreDestino(vista, x.zona_o_area)}</span>
                      <span>{`Encuestas ${formatoConteo(x.rango_encuestas.desde)} a ${formatoConteo(x.rango_encuestas.hasta)}`}</span>
                      <span>{fraseMetas(vista, x)}</span>
                      {fraseEstrato(vista, x) ? <span>{fraseEstrato(vista, x)}</span> : null}
                      {x.area_asignada.length ? <span>{`${x.area_asignada.length} centros poblados, hasta ${formatoConteo(x.tope_por_punto)} por centro`}</span> : null}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
