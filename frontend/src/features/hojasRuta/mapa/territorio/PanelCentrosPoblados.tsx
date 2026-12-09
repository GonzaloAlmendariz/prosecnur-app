import { useMemo, useState } from "react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { MapPin } from "../../../../vendor/lucide-react";
import { cajaDeCentro, nombreDelCentro, ordenarCentros, type EstadoCentros } from "./centrosPoblados";
import { FilaFoco } from "./FilaFoco";
import { MuestraRuralDistrito } from "./MuestraRuralDistrito";
import "./panelCapa.css";

const COLUMNAS = "44px minmax(0, 1fr) 64px 52px";

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Panel de la capa "Centros poblados" del distrito: cuántos hay, urbanos y rurales, sus habitantes, y la lista con su
 * código y su población del censo. Cada fila señala su punto en el mapa y el clic lo encuadra, como las zonas y las vías.
 */
export function PanelCentrosPoblados({ estado, ubigeo = null, soloRurales = false }: { estado: EstadoCentros; ubigeo?: string | null; soloRurales?: boolean }) {
  const [busqueda, setBusqueda] = useState("");
  const todos = useMemo(() => ordenarCentros(estado.centros ?? []), [estado.centros]);
  const filtro = sinTildes(busqueda.trim());
  const filas = useMemo(
    () => (filtro ? todos.filter((c) => sinTildes(c.nombre).includes(filtro) || c.codccpp.includes(filtro) || c.idccpp.includes(filtro)) : todos),
    [todos, filtro],
  );
  if (estado.cargando) return <LoadingBlock variant="inline" label="Cargando los centros poblados del distrito" />;
  if (!estado.centros || !estado.centros.length) {
    return <EstadoVacio icono={<MapPin size={16} />} titulo="Sin centros poblados" descripcion={estado.aviso ?? "El Censo 2017 no registra centros poblados en este distrito."} />;
  }
  const urbanos = todos.filter((c) => c.area === "urbana").length;
  const rurales = todos.filter((c) => c.area === "rural").length;
  const conPoblacion = todos.filter((c) => typeof c.poblacion === "number");
  const habitantes = conPoblacion.reduce((s, c) => s + (c.poblacion ?? 0), 0);
  return (
    <div className="hr-pcapa">
      <div className="hr-pcapa-titulo">
        <h2>Centros poblados</h2>
        <span>Censo 2017</span>
      </div>
      <p className="hr-pcapa-nota">Centro poblado: localidad que el INEI registra en el censo con un código propio, urbana o rural.</p>
      <dl className={conPoblacion.length ? "hr-pcapa-cifras hr-pcapa-cifras--4" : "hr-pcapa-cifras"} data-qa-geometry-group="hojas-ruta/cifras-capa" data-qa-geometry-contract="equal">
        <div><dd>{formatoConteo(todos.length)}</dd><dt>{todos.length === 1 ? "centro poblado" : "centros poblados"}</dt></div>
        <div><dd>{formatoConteo(urbanos)}</dd><dt>{urbanos === 1 ? "urbano" : "urbanos"}</dt></div>
        <div><dd>{formatoConteo(rurales)}</dd><dt>{rurales === 1 ? "rural" : "rurales"}</dt></div>
        {conPoblacion.length ? <div><dd>{formatoConteo(habitantes)}</dd><dt>{habitantes === 1 ? "habitante" : "habitantes"}</dt></div> : null}
      </dl>
      {ubigeo ? <MuestraRuralDistrito ubigeo={ubigeo} soloRurales={soloRurales} centros={todos} /> : null}
      <section className="hr-pcapa-bloque" data-crece="">
        <h3>Cada centro poblado<span>{filtro ? `${formatoConteo(filas.length)} de ${formatoConteo(todos.length)}` : "urbanos primero"}</span></h3>
        <input className="hr-mapa-buscar" type="search" aria-label="Buscar centro poblado" placeholder="Nombre o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <div className="hr-pcapa-cabtabla" style={{ gridTemplateColumns: COLUMNAS }} aria-hidden="true"><span>Código</span><span style={{ textAlign: "left" }}>Nombre</span><span>Población</span><span>Área</span></div>
        {filas.length ? (
          <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/centros-poblados" data-qa-geometry-contract="equal">
            {filas.map((c) => (
              <FilaFoco key={c.idccpp} foco={{ tipo: "centro", id: c.idccpp, caja: cajaDeCentro(c) }} titulo={`${nombreDelCentro(c)} (${c.idccpp}): encuadrar en el mapa`} columnas={COLUMNAS}>
                <span className="hr-pcapa-num">{c.codccpp}</span>
                <span>{c.nombre ? nombreDelCentro(c) : "Sin nombre"}</span>
                <span className="hr-pcapa-num">{typeof c.poblacion === "number" ? formatoConteo(c.poblacion) : "Sin dato"}</span>
                <span className="hr-pcapa-suave">{c.area === "urbana" ? "Urbana" : c.area === "rural" ? "Rural" : "Sin dato"}</span>
              </FilaFoco>
            ))}
          </ul>
        ) : (
          <p className="hr-pcapa-nota">Ningún centro poblado coincide con "{busqueda.trim()}".</p>
        )}
      </section>
      <p className="hr-pcapa-pie">Pasa el puntero por un centro poblado para verlo en el mapa; el clic lo encuadra.</p>
    </div>
  );
}
