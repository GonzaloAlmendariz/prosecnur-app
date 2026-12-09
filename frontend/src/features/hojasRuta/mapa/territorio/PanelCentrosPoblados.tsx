import { useMemo, useState } from "react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { formatoConteo, formatoDecimalFijo } from "../../../../lib/formatoNumero";
import { MapPin } from "../../../../vendor/lucide-react";
import { cajaDeCentro, nombreDelCentro, ordenarCentros, poblacionMaxima, resumirCentros, type EstadoCentros } from "./centrosPoblados";
import { FilaFoco, Pista } from "./FilaFoco";
import "./panelCapa.css";

const COLUMNAS = "44px minmax(0, 1fr) 96px";
const COLUMNAS_REGION = "minmax(0, 1fr) 52px 96px";
const URBANA = "var(--pulso-module-routes)";
const RURAL = "color-mix(in srgb, var(--pulso-module-routes) 45%, var(--pulso-surface))";

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const conPorcentaje = (n: number, total: number) => (total > 0 ? `${formatoConteo(n)} (${formatoDecimalFijo((n / total) * 100, 1)} %)` : formatoConteo(n));
const AREA: Record<"urbana" | "rural", string> = { urbana: "Urbana", rural: "Rural" };

/**
 * Panel de la capa "Centros poblados" del distrito: población censada, su reparto entre lo urbano y lo rural y por
 * región natural, y la lista de centros poblados de mayor a menor población. Cada fila señala su símbolo en el mapa y
 * el clic lo encuadra, como las zonas y las vías.
 */
export function PanelCentrosPoblados({ estado }: { estado: EstadoCentros }) {
  const [busqueda, setBusqueda] = useState("");
  const todos = useMemo(() => ordenarCentros(estado.centros ?? []), [estado.centros]);
  const resumen = useMemo(() => resumirCentros(todos), [todos]);
  const maxima = useMemo(() => poblacionMaxima(todos), [todos]);
  const filtro = sinTildes(busqueda.trim());
  const filas = useMemo(
    () => (filtro ? todos.filter((c) => sinTildes(c.nombre).includes(filtro) || c.codccpp.includes(filtro) || c.idccpp.includes(filtro)) : todos),
    [todos, filtro],
  );
  if (estado.cargando) return <LoadingBlock variant="inline" label="Cargando los centros poblados del distrito" />;
  if (!estado.centros || !estado.centros.length) {
    return <EstadoVacio icono={<MapPin size={16} />} titulo="Sin centros poblados" descripcion={estado.aviso ?? "El Censo 2017 no registra centros poblados en este distrito."} />;
  }
  const conPoblacion = resumen.conDato > 0;
  const maxRegion = Math.max(0, ...resumen.porRegion.map((r) => r.poblacion));
  return (
    <div className="hr-pcapa">
      <div className="hr-pcapa-titulo">
        <h2>Centros poblados</h2>
        <span>Censo 2017</span>
      </div>
      <p className="hr-pcapa-nota">Centro poblado: localidad que el INEI registra en el censo con un código propio, urbana o rural.</p>
      <dl className="hr-pcapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-capa" data-qa-geometry-contract="equal">
        <div><dd>{formatoConteo(resumen.centros)}</dd><dt>{resumen.centros === 1 ? "centro poblado" : "centros poblados"}</dt></div>
        <div><dd>{conPoblacion ? formatoConteo(resumen.poblacion) : "Sin dato"}</dd><dt>habitantes censados</dt></div>
        <div><dd>{conPoblacion ? formatoConteo(resumen.viviendas) : "Sin dato"}</dd><dt>viviendas particulares</dt></div>
      </dl>
      {conPoblacion ? (
        <section className="hr-pcapa-bloque">
          <h3>Población por área<span>{formatoConteo(resumen.poblacion)} habitantes</span></h3>
          <div className="hr-pcapa-barra" aria-hidden="true">
            {resumen.porArea.map((a) => (a.poblacion > 0 ? <i key={a.area} style={{ flexGrow: a.poblacion, background: a.area === "urbana" ? URBANA : RURAL }} /> : null))}
          </div>
          <ul className="hr-pcapa-ley">
            {resumen.porArea.map((a) => (
              <li key={a.area}>
                <i style={{ background: a.area === "urbana" ? URBANA : RURAL, borderRadius: "50%" }} />
                {AREA[a.area]}, {a.centros === 1 ? "1 centro poblado" : `${formatoConteo(a.centros)} centros poblados`}
                <b>{conPorcentaje(a.poblacion, resumen.poblacion)}</b>
              </li>
            ))}
          </ul>
          {resumen.sinPoblacion > 0 ? (
            <p className="hr-pcapa-nota">
              {resumen.sinPoblacion === 1 ? "1 centro poblado tiene" : `${formatoConteo(resumen.sinPoblacion)} centros poblados tienen`} viviendas pero ninguna persona censada.
            </p>
          ) : null}
        </section>
      ) : null}
      {conPoblacion && resumen.porRegion.length ? (
        <section className="hr-pcapa-bloque">
          <h3>Por región natural<span>según piso altitudinal</span></h3>
          <div className="hr-pcapa-cabtabla" style={{ gridTemplateColumns: COLUMNAS_REGION }} aria-hidden="true"><span style={{ textAlign: "left" }}>Región</span><span>Centros</span><span>Habitantes</span></div>
          <ul className="hr-pcapa-filas">
            {resumen.porRegion.map((r) => (
              <li key={r.region} className="hr-pcapa-dato" style={{ gridTemplateColumns: COLUMNAS_REGION }}>
                <span>{r.region}</span>
                <span className="hr-pcapa-num">{formatoConteo(r.centros)}</span>
                <span className="hr-pcapa-con-pista hr-pcapa-con-pista--ancha"><Pista valor={r.poblacion} maximo={maxRegion} color={RURAL} /><span className="hr-pcapa-num"><b>{formatoConteo(r.poblacion)}</b></span></span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="hr-pcapa-bloque" data-crece="">
        <h3>Cada centro poblado<span>{filtro ? `${formatoConteo(filas.length)} de ${formatoConteo(todos.length)}` : conPoblacion ? "de mayor a menor población" : "urbanos primero"}</span></h3>
        <input className="hr-mapa-buscar" type="search" aria-label="Buscar centro poblado" placeholder="Nombre o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <div className="hr-pcapa-cabtabla" style={{ gridTemplateColumns: COLUMNAS }} aria-hidden="true"><span>Código</span><span style={{ textAlign: "left" }}>Nombre</span><span>Habitantes</span></div>
        {filas.length ? (
          <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/centros-poblados" data-qa-geometry-contract="equal">
            {filas.map((c) => {
              const detalle = [c.area ? AREA[c.area] : "", c.altitud !== null ? `${formatoConteo(c.altitud)} m s. n. m.` : ""].filter(Boolean).join(", ");
              return (
                <FilaFoco key={c.idccpp} foco={{ tipo: "centro", id: c.idccpp, caja: cajaDeCentro(c) }} titulo={`${nombreDelCentro(c)} (${c.idccpp}): encuadrar en el mapa`} columnas={COLUMNAS}>
                  <span className="hr-pcapa-num">{c.codccpp}</span>
                  <span className="hr-pcapa-dos">
                    <span>{c.nombre ? nombreDelCentro(c) : "Sin nombre"}</span>
                    {detalle ? <small>{detalle}</small> : null}
                  </span>
                  <span className="hr-pcapa-con-pista hr-pcapa-con-pista--ancha">
                    <Pista valor={c.poblacion ?? 0} maximo={maxima} color={c.area === "urbana" ? URBANA : RURAL} />
                    <span className="hr-pcapa-num">{c.poblacion === null ? "Sin dato" : <b>{formatoConteo(c.poblacion)}</b>}</span>
                  </span>
                </FilaFoco>
              );
            })}
          </ul>
        ) : (
          <p className="hr-pcapa-nota">Ningún centro poblado coincide con "{busqueda.trim()}".</p>
        )}
      </section>
      <p className="hr-pcapa-pie">Población y viviendas: Directorio Nacional de Centros Poblados, Censos Nacionales 2017 (INEI). Pasa el puntero por un centro poblado para verlo en el mapa; el clic lo encuadra.</p>
    </div>
  );
}
