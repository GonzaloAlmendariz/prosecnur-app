import { useState } from "react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { Route } from "../../../../vendor/lucide-react";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { longitudLegible, type GrupoVias } from "../lienzo/calles";
import { TEXTO_SIN_CALLES, type SinCalles } from "./capaDentro";
import { atribucionCalles } from "./dibujoVistaDistrito";
import { resumenVias } from "./resumenDistrito";
import "./panelCapa.css";
import "./viasPrincipales.css";

/** Cuántas vías se ven por grupo antes de pedir el resto (la lista no abre otro scroll dentro del inspector, C4). */
export const VIAS_A_LA_VISTA = 6;

const PLURAL: Record<GrupoVias["rango"], string> = { 3: "vías expresas", 2: "avenidas", 1: "jirones" };
const SINGULAR: Record<GrupoVias["rango"], string> = { 3: "Vía expresa", 2: "Avenida", 1: "Jirón" };
const km = (m: number) => `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km`;

type Props = {
  /** null mientras cargan las calles del distrito. */
  grupos: readonly GrupoVias[] | null;
  sinCalles: SinCalles | null;
  resaltada: string | null;
  encuadrada: string | null;
  onResaltar: (clave: string | null) => void;
  onEncuadrar: (clave: string) => void;
  /** De dónde salieron las calles (la fuente que pide su licencia). */
  fuente?: string | null;
};

/**
 * Panel de la capa Calles del distrito (Z4 y checklist-panel-distrito-por-capa-2026-11-15): el resumen de la red vial
 * (vías con nombre, kilómetros y longitud por jerarquía) y la lista de vías agrupadas por jerarquía, cada una una vez,
 * de la más larga a la más corta y con una barra de su longitud. Al pasar el puntero (o el foco) se resalta en el mapa;
 * el clic la encuadra.
 */
export function ViasPrincipales({ grupos, sinCalles, resaltada, encuadrada, onResaltar, onEncuadrar, fuente = null }: Props) {
  const [abiertos, setAbiertos] = useState<ReadonlySet<number>>(() => new Set());
  const conNombre = grupos?.some((g) => g.vias.length) ?? false;
  const red = grupos && conNombre ? resumenVias(grupos) : null;
  const atribucion = atribucionCalles(fuente);
  return (
    <section className="hr-vias hr-pcapa" aria-labelledby="hr-vias-titulo">
      <div className="hr-pcapa-titulo"><h2 id="hr-vias-titulo">Vías principales</h2></div>
      {red ? (
        <>
          <dl className="hr-pcapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-capa" data-qa-geometry-contract="equal">
            <div><dd>{formatoConteo(red.conNombre)}</dd><dt>vías principales</dt></div>
            <div><dd>{km(red.metros)}</dd><dt>de vías principales en el distrito</dt></div>
            <div><dd>{formatoConteo(red.porRango[0].vias + red.porRango[1].vias)}</dd><dt>avenidas o vías expresas</dt></div>
          </dl>
          <div className="hr-pcapa-bloque">
            <h3>Longitud por jerarquía<span>{km(red.metros)}</span></h3>
            <div className="hr-vias-red" aria-hidden="true">
              {red.porRango.map((r) => (r.metros > 0 ? <i key={r.rango} data-rango={r.rango} style={{ flexGrow: r.metros }} /> : null))}
            </div>
            <ul className="hr-pcapa-ley">
              {red.porRango.filter((r) => r.metros > 0).map((r) => (
                <li key={r.rango}><i className="hr-via-muestra" data-rango={r.rango} aria-hidden="true" style={{ width: 18 }} />{SINGULAR[r.rango]}<b>{km(r.metros)}</b></li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
      {grupos === null ? (
        <LoadingBlock variant="inline" label="Cargando las calles del distrito" />
      ) : sinCalles ? (
        <EstadoVacio icono={<Route size={16} />} titulo="Sin mapa de calles" descripcion={TEXTO_SIN_CALLES[sinCalles]} />
      ) : !conNombre ? (
        <EstadoVacio icono={<Route size={16} />} titulo="Vías sin nombre" descripcion="La cartografía de este distrito no trae el nombre de sus vías." />
      ) : (
        <div className="hr-vias-grupos" data-qa-geometry-group="hojas-ruta/vias-principales" data-qa-geometry-contract="intrinsic">
          {grupos.map((g) => {
            const abierto = abiertos.has(g.rango);
            const larga = g.vias[0]?.longitudM ?? 0;
            const vistas = abierto ? g.vias : g.vias.slice(0, VIAS_A_LA_VISTA);
            return (
              <div key={g.rango} className="hr-vias-grupo" data-qa-geometry-member="">
                <h4>
                  {g.titulo} <span>{g.vias.length}</span>
                </h4>
                <ul onMouseLeave={() => onResaltar(null)} data-qa-geometry-group={`hojas-ruta/vias-rango-${g.rango}`} data-qa-geometry-contract="equal">
                  {vistas.map((v) => (
                    <li key={v.clave}>
                      <button
                        type="button"
                        className="hr-vias-fila"
                        aria-pressed={encuadrada === v.clave}
                        data-resaltada={resaltada === v.clave || undefined}
                        title={`${v.nombre}: encuadrar en el mapa`}
                        onMouseEnter={() => onResaltar(v.clave)}
                        onFocus={() => onResaltar(v.clave)}
                        onBlur={() => onResaltar(null)}
                        onClick={() => onEncuadrar(v.clave)}
                      >
                        <i className="hr-via-muestra" data-rango={g.rango} aria-hidden="true" />
                        <span>{v.nombre}</span>
                        <span className="hr-pcapa-pista" aria-hidden="true"><i style={{ width: `${larga > 0 ? Math.max(3, (v.longitudM / larga) * 100) : 0}%`, background: "var(--pulso-mapa-viv-3)" }} /></span>
                        <small>{longitudLegible(v.longitudM)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
                {g.vias.length > VIAS_A_LA_VISTA ? (
                  <button
                    type="button"
                    className="hr-vias-mas"
                    aria-expanded={abierto}
                    onClick={() => setAbiertos((prev) => {
                      const sig = new Set(prev);
                      if (sig.has(g.rango)) sig.delete(g.rango);
                      else sig.add(g.rango);
                      return sig;
                    })}
                  >
                    {abierto ? "Ver menos" : `Ver las ${g.vias.length} ${PLURAL[g.rango]}`}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {red && atribucion ? <p className="hr-pcapa-pie">Fuente: {atribucion.replace(/^Vías: /, "")}.</p> : null}
    </section>
  );
}
