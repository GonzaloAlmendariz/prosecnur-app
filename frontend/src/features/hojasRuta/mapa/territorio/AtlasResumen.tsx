import { formatoConteo } from "../../../../lib/formatoNumero";
import { MapPinned } from "../../../../vendor/lucide-react";
import { InspectorCabecera } from "../InspectorCabecera";
import type { CiudadAtlas } from "./ciudades";
import "./panelCapa.css";
import "./atlasResumen.css";

/**
 * Panel del atlas sin ciudad elegida (loop de pulido, L5). Antes era una pregunta ("¿Dónde se hace el estudio?") con
 * tres pasos y el resto del alto vacío. Ahora resume las ciudades con cartografía y muestra la captación del marco de
 * cada una, que es lo que decide si conviene muestrear ahí: el marco de manzanas 2017 frente a la población censada en
 * 2025. Cada fila abre su ciudad en el atlas.
 */

/** Por debajo de esto el marco deja fuera demasiada población (el mismo umbral que la tarjeta de la ciudad). */
export const CAPTACION_BAJA = 55;

const enMiles = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} M` : `${formatoConteo(Math.round(n / 1000))} mil`);

export function AtlasResumen({ ciudades, enEstudio, onEnfocar }: {
  ciudades: readonly CiudadAtlas[];
  /** Códigos de las ciudades del estudio. */
  enEstudio: readonly string[];
  onEnfocar: (codigo: string) => void;
}) {
  const habitantes = ciudades.reduce((a, c) => a + c.poblacion, 0);
  const manzanas = ciudades.reduce((a, c) => a + c.manzanas, 0);
  const conCaptacion = [...ciudades].filter((c) => c.captacion !== null).sort((a, b) => (b.captacion ?? 0) - (a.captacion ?? 0));
  const bajas = conCaptacion.filter((c) => (c.captacion ?? 0) < CAPTACION_BAJA).length;
  return (
    <>
      <InspectorCabecera icono={MapPinned} sobre="Territorio" titulo="Ciudades con cartografía" />
      <div className="hr-mapa-ins-cuerpo">
        <div className="hr-pcapa">
          <dl className="hr-pcapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-atlas-peru" data-qa-geometry-contract="equal">
            <div><dd>{formatoConteo(ciudades.length)}</dd><dt>{ciudades.length === 1 ? "ciudad" : "ciudades"}</dt></div>
            <div><dd>{enMiles(habitantes)}</dd><dt>habitantes</dt></div>
            <div><dd>{enMiles(manzanas)}</dd><dt>manzanas</dt></div>
          </dl>
          <ol className="hr-atlas-pasos" aria-label="Cómo se elige el territorio">
            <li>Abre una ciudad</li>
            <li>Agrégala al estudio</li>
            <li>Elige sus distritos</li>
          </ol>
          {conCaptacion.length ? (
            <section className="hr-pcapa-bloque" data-crece="">
              <h3>Captación del marco por ciudad<span>{bajas ? `${formatoConteo(bajas)} bajo ${CAPTACION_BAJA} %` : "todas sobre " + CAPTACION_BAJA + " %"}</span></h3>
              <p className="hr-pcapa-nota">Población censada en 2025 que vive en manzanas del marco 2017. La línea marca {CAPTACION_BAJA} %.</p>
              <ul className="hr-pcapa-filas hr-atlas-capt">
                {conCaptacion.map((c) => {
                  const v = Math.max(0, Math.min(100, c.captacion ?? 0));
                  const baja = v < CAPTACION_BAJA;
                  const delEstudio = enEstudio.includes(c.codigo);
                  return (
                    <li key={c.codigo}>
                      <button type="button" className="hr-atlas-capt-fila" data-baja={baja || undefined} data-estudio={delEstudio || undefined} onClick={() => onEnfocar(c.codigo)} title={`Abrir ${c.nombre} en el atlas`}>
                        <span className="hr-atlas-capt-nombre">{c.nombre}</span>
                        <span className="hr-atlas-capt-pista" aria-hidden="true">
                          <i style={{ width: `${v}%` }} />
                          <em style={{ left: `${CAPTACION_BAJA}%` }} />
                        </span>
                        <span className="hr-pcapa-num"><b>{Math.round(v)} %</b></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="hr-pcapa-pie">El tono del módulo marca las ciudades del estudio.</p>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
