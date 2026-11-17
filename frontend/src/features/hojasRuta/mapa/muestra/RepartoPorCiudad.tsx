import { formatoConteo } from "../../../../lib/formatoNumero";
import { nombreDistrito } from "../nombres";
import { CabeceraCiudad } from "../territorio/gruposPorCiudad";
import { ciudadesDeProvincias, textoDeCiudades } from "../territorio/ciudades";
import { MACRORREGIONES } from "./EstratoMuestral";
import type { CiudadDelReparto, RepartoPorCiudad as Reparto } from "./repartoPorCiudadModelo";
import "./repartoPorCiudad.css";

/**
 * Reparto de la muestra con estrato provincia: las ciudades visitadas, primero las fijas y luego las aleatorias,
 * con sus rutas y entrevistas; sus distritos se abren debajo. Las ciudades no seleccionadas cierran la lista.
 */

const macro = (m: string) => MACRORREGIONES[m] ?? m;
const rutas = (n: number) => `${formatoConteo(n)} ${n === 1 ? "ruta" : "rutas"}`;
const sumaRutas = (cs: readonly CiudadDelReparto[]) => cs.reduce((a, c) => a + c.rutas, 0);
/** Las filas son provincias; el conteo va en ciudades del mapa (Lima y Callao es una) y dice las provincias si son más. */
const ciudades = (cs: readonly { codigo: string }[]) => textoDeCiudades(ciudadesDeProvincias(cs.map((c) => c.codigo)), cs.length);

function FilaCiudad({ ciudad, tope }: { ciudad: CiudadDelReparto; tope: number }) {
  const n = ciudad.distritos.length;
  return (
    <li className="hr-reparto-ciudad" data-condicion={ciudad.condicion} data-qa-geometry-member="">
      <div className="hr-muestra-rep-cab">
        <strong className="hr-muestra-rep-nombre">{ciudad.nombre}</strong>
        <b>{rutas(ciudad.rutas)}</b>
      </div>
      <div className="hr-muestra-barra" aria-hidden="true">
        <i style={{ width: `${(ciudad.rutas / tope) * 100}%` }} />
      </div>
      <small>
        {formatoConteo(ciudad.entrevistas)} entrevistas en {formatoConteo(n)} {n === 1 ? "distrito" : "distritos"}
        {ciudad.condicion === "sorteada" ? `, aleatoria en ${macro(ciudad.macrorregion)} (π ${ciudad.pi.toFixed(2)})` : ""}
      </small>
      {ciudad.areas.length > 1 ? (
        <small>Por áreas: {ciudad.areas.map((a) => `${a.etiqueta.replace(/^Lima /, "")} ${formatoConteo(a.rutas)}`).join(", ")}</small>
      ) : null}
      {n ? (
        <details className="hr-reparto-distritos">
          <summary>Distritos{ciudad.sinRuta ? ` (${formatoConteo(ciudad.sinRuta)} sin ruta)` : ""}</summary>
          <ul>
            {ciudad.distritos.map((d) => (
              <li key={d.ubigeo}>
                <span>{nombreDistrito(d.distrito)}</span>
                <span>{Number.isInteger(d.rutas) ? rutas(d.rutas) : `${formatoConteo(d.entrevistas)} entr.`}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

export function RepartoPorCiudad({ reparto }: { reparto: Reparto }) {
  const tope = Math.max(1, ...[...reparto.fijas, ...reparto.aleatorias].map((c) => c.rutas));
  return (
    <ul className="hr-muestra-reparto hr-reparto-ciudades" aria-label="Reparto por ciudad" data-qa-geometry-group="hojas-ruta/reparto-ciudades" data-qa-geometry-contract="intrinsic">
      {reparto.fijas.length ? <CabeceraCiudad key="fijas" nombre="Ciudades fijas" resumen={`${ciudades(reparto.fijas)}, ${rutas(sumaRutas(reparto.fijas))}`} /> : null}
      {reparto.fijas.map((c) => <FilaCiudad key={c.codigo} ciudad={c} tope={tope} />)}
      {reparto.aleatorias.length ? <CabeceraCiudad key="aleatorias" nombre="Ciudades aleatorias" resumen={`${ciudades(reparto.aleatorias)}, ${rutas(sumaRutas(reparto.aleatorias))}`} /> : null}
      {reparto.aleatorias.map((c) => <FilaCiudad key={c.codigo} ciudad={c} tope={tope} />)}
      {reparto.noVisitadas.length ? <CabeceraCiudad key="no-visitadas" nombre="No seleccionadas" resumen={ciudades(reparto.noVisitadas)} /> : null}
      {reparto.noVisitadas.map((c) => (
        <li key={c.codigo} className="hr-reparto-ciudad" data-condicion="no_sorteada" data-qa-geometry-member="">
          <div className="hr-muestra-rep-cab">
            <span className="hr-muestra-rep-nombre">{c.nombre}</span>
            <small>{macro(c.macrorregion)} (π {c.pi.toFixed(2)})</small>
          </div>
        </li>
      ))}
    </ul>
  );
}
