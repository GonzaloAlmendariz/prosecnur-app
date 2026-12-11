import { Fragment } from "react";
import { fmt } from "../rotulos";
import type { DesgloseDelRegistro } from "./coordinacionModelo";

/**
 * Control › Equipo: lo que campo declaró en el registro del coordinador por
 * código de resultado, por encuestador. "Total de intentos" es el del Excel:
 * la manzana no elegible va después y no suma.
 */
export function ResultadosDeLasVisitas({ desglose }: { desglose: DesgloseDelRegistro | null }) {
  if (!desglose) return null;
  const { columnas, filas, total } = desglose;
  return (
    <details className="mon-eq-region" open>
      <summary>Resultados de las visitas según el registro, {fmt(total.total)} intentos declarados</summary>
      <div className="mon-eq-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Resultados de las visitas, con desplazamiento">
        <table className="mon-eq-tabla mon-eq-resultados">
          <thead>
            <tr>
              <th scope="col">Encuestador</th>
              {columnas.map((c, i) => (
                <Fragment key={c.codigo}>
                  {!c.cuenta && (i === 0 || columnas[i - 1].cuenta) ? <th scope="col" className="is-num">Total de intentos</th> : null}
                  <th scope="col" className="is-num" title={c.cuenta ? `Código ${c.codigo}` : `Código ${c.codigo}, no suma intentos`}>{c.rotulo}</th>
                </Fragment>
              ))}
              {columnas.every((c) => c.cuenta) ? <th scope="col" className="is-num">Total de intentos</th> : null}
            </tr>
          </thead>
          <tbody>
            {[...filas, total].map((f) => (
              <tr key={f.clave}>
                <th scope="row">{f.clave === "total" ? <b>{f.nombre}</b> : f.nombre}</th>
                {f.valores.map((v, i) => (
                  <Fragment key={columnas[i].codigo}>
                    {!columnas[i].cuenta && (i === 0 || columnas[i - 1].cuenta) ? <td className="is-num"><b>{fmt(f.total)}</b></td> : null}
                    <td className="is-num">{v == null ? "—" : fmt(v)}</td>
                  </Fragment>
                ))}
                {columnas.every((c) => c.cuenta) ? <td className="is-num"><b>{fmt(f.total)}</b></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
