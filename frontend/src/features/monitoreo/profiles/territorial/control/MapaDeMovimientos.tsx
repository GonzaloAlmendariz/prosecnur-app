import { AvanceDeMapas } from "../../../../hojasRuta/mapa/AvanceDeMapas";
import { useMemo, useRef } from "react";
import type { TerritorialBlockProgress } from "../../../../../api/client";
import { CargaDeBloque } from "../../../../../components/CargaDeBloque";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt } from "../rotulos";
import {
  LIMA_MAP_HEIGHT,
  LIMA_MAP_WIDTH,
  buildTerritorialMapProjection,
  selectTerritorialMapFeatures,
  territorialFeaturePath,
} from "../TerritorialRouteCoverageAtlas";
import { centroDeManzana } from "../avance/mapaModel";
import { useCartografiaDelMapa } from "../avance/useCartografiaDelMapa";
import { marcoDePantalla, type CajaPx } from "../mapa/callesDelMapa";
import { FondoDeCalles, RotulosDeCalles } from "../mapa/CapasDeCalles";
import { esquinasDeEncuadre } from "../mapa/encuadreDeMovimiento";
import { useCapaDeCalles, useTamanoDeSvg } from "../mapa/useCallesDelMapa";

/**
 * El movimiento que el mapa muestra: el paquete elegido en la lista. `distancia` es la del motor ("0.45 km"), medida
 * en línea recta entre las dos manzanas; "Sin distancia" si el motor no la tiene.
 */
export type MovimientoEnfocado = {
  origen: string;
  destino: string;
  umpOrigen: string;
  umpDestino: string;
  casos: number;
  distancia: string;
};

const VISTA = { x: 0, y: 0, ancho: LIMA_MAP_WIDTH, alto: LIMA_MAP_HEIGHT };
// La vista se ajusta con `meet`: en el eje holgado se ve algo más que el viewBox y ahí también van calles.
const RECORTE_DE_CALLES: [number, number, number, number] = [-400, -400, LIMA_MAP_WIDTH + 400, LIMA_MAP_HEIGHT + 400];
/** Alto del rótulo de una UMP y aire entre la manzana y su rótulo, en píxeles de pantalla. */
const ALTO_ROTULO = 22;
const AIRE_ROTULO = 10;

function bloqueMinimo(id: string): TerritorialBlockProgress {
  return {
    id_manzana: id, ubigeo: id.slice(0, 6), distrito: "", zona: "", manzana: "", tipo_manzana: "",
    meta: null, validas: 0, revision: 0, no_defendibles: 0, avance_pct: null, brecha: null,
  };
}

const casosEnTexto = (n: number) => `${fmt(n)} ${n === 1 ? "caso" : "casos"}`;

/** "UMP 110 cede 3 casos a UMP 102, a 0.65 km en línea recta". La distancia es la del motor, que no sigue las vías. */
export function fraseDelMovimiento(m: MovimientoEnfocado): string {
  const base = `UMP ${m.umpOrigen} cede ${casosEnTexto(m.casos)} a UMP ${m.umpDestino}`;
  return /\d/.test(m.distancia) ? `${base}, a ${m.distancia} en línea recta` : base;
}

/** La fuente del fondo en una línea: "Manzanas y vías: INEI 2017" cuando las dos vienen de la misma. */
export function fuenteDelMapa(atribucionVias: string): string {
  const vias = atribucionVias.replace(/^vías\s+/, "");
  if (!vias || vias === "INEI 2017") return "Manzanas y vías: INEI 2017";
  return `Manzanas: INEI 2017. Vías: ${vias}`;
}

/**
 * Control › Subsanaciones (M6, con la dirección de Gonzalo): una subsanación pasa casos de una manzana con excedente a
 * otra con déficit. El mapa muestra solo el paquete elegido: la manzana que cede y la que recibe, cada una con su color
 * y su rótulo, sobre las calles tenues, encuadradas juntas. La relación (quién cede, cuántos, a quién, a qué distancia)
 * va en texto arriba del mapa, no en flechas.
 */
export function MapaDeMovimientos({ movimiento }: { movimiento: MovimientoEnfocado }) {
  const ubigeos = useMemo(
    () => [...new Set([movimiento.origen, movimiento.destino].map((id) => normalizeRouteBlockCode(id.slice(0, 6))).filter(Boolean))],
    [movimiento.origen, movimiento.destino],
  );
  const cartografia = useCartografiaDelMapa(ubigeos, null);
  const extremos = useMemo(() => {
    const features = ubigeos.flatMap((ubigeo) => cartografia.base[ubigeo]?.blockMap?.geojson?.features ?? []);
    const pares = selectTerritorialMapFeatures(features, [movimiento.origen, movimiento.destino].map(bloqueMinimo));
    const de = (id: string) => {
      const par = pares.find((p) => p.block.id_manzana === id);
      const centro = par ? centroDeManzana(par.feature) : null;
      return par && centro ? { feature: par.feature, centro } : null;
    };
    const a = de(movimiento.origen);
    const b = de(movimiento.destino);
    return a && b ? { a, b } : null;
  }, [cartografia.base, movimiento.origen, movimiento.destino, ubigeos]);
  const proyeccion = useMemo(
    () => buildTerritorialMapProjection([], extremos ? [extremos.a.feature, extremos.b.feature] : [], [], 70, extremos ? esquinasDeEncuadre(extremos.a.centro, extremos.b.centro, 320) : []),
    [extremos],
  );

  const svgRef = useRef<SVGSVGElement | null>(null);
  const tamano = useTamanoDeSvg(svgRef, `${movimiento.origen}|${movimiento.destino}|${Boolean(extremos)}`);
  const marco = marcoDePantalla(VISTA, tamano);
  const upp = marco.upp;

  // Los rótulos van hacia afuera del par: el de arriba sobre su manzana y el de abajo bajo la suya, sin pisarse.
  const rotulos = useMemo(() => {
    if (!extremos) return null;
    const m = marcoDePantalla(VISTA, tamano);
    const pa = proyeccion.project(extremos.a.centro.lon, extremos.a.centro.lat);
    const pb = proyeccion.project(extremos.b.centro.lon, extremos.b.centro.lat);
    const aArriba = pa.y <= pb.y;
    const textoA = `UMP ${movimiento.umpOrigen}, cede ${fmt(movimiento.casos)}`;
    const textoB = `UMP ${movimiento.umpDestino}, recibe ${fmt(movimiento.casos)}`;
    const ancho = (texto: string) => texto.length * 7 + 18;
    const ubicar = (p: { x: number; y: number }, texto: string, arriba: boolean) => {
      const w = ancho(texto);
      const xPx = Math.min(Math.max((p.x - m.x0) / m.upp, w / 2 + 6), m.ancho - w / 2 - 6);
      const yPx = (p.y - m.y0) / m.upp + (arriba ? -(AIRE_ROTULO + ALTO_ROTULO / 2) : AIRE_ROTULO + ALTO_ROTULO / 2);
      return { texto, w, xPx, yPx, x: m.x0 + xPx * m.upp, y: m.y0 + yPx * m.upp };
    };
    return [
      { clase: "mon-sub-cede", ...ubicar(pa, textoA, aArriba) },
      { clase: "mon-sub-recibe", ...ubicar(pb, textoB, !aArriba) },
    ];
  }, [extremos, movimiento.casos, movimiento.umpDestino, movimiento.umpOrigen, proyeccion, tamano]);
  // Los rótulos de las dos UMP ocupan su lugar: el nombre de una calle no se les monta.
  const ocupadas = useMemo((): CajaPx[] => (rotulos ?? []).map((r) => ({ x: r.xPx - r.w / 2, y: r.yPx - ALTO_ROTULO / 2, w: r.w, h: ALTO_ROTULO })), [rotulos]);
  const calles = useCapaDeCalles({
    ubigeos,
    proyeccion,
    recorte: RECORTE_DE_CALLES,
    vista: VISTA,
    tamano,
    ocupadas,
    activa: Boolean(extremos),
  });
  const cargando = cartografia.cargando || calles.cargando;

  return (
    <figure id="mon-sub-mapa" className="mon-sub-mapa">
      <p className="mon-sub-mapa-frase">{fraseDelMovimiento(movimiento)}</p>
      {/* El lienzo es la superficie que recorta el mapa: las calles siguen más allá del encuadre. */}
      <div className="mon-sub-mapa-lienzo">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${LIMA_MAP_WIDTH} ${LIMA_MAP_HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`Manzana de la UMP ${movimiento.umpOrigen}, que cede, y de la UMP ${movimiento.umpDestino}, que recibe, sobre sus calles`}
        >
          <FondoDeCalles calles={calles} />
          <RotulosDeCalles calles={calles} />
          {extremos && rotulos ? (
            <g className="mon-sub-mapa-par" aria-hidden="true">
              <path className="mon-sub-cede" d={territorialFeaturePath(extremos.a.feature, proyeccion) ?? undefined} />
              <path className="mon-sub-recibe" d={territorialFeaturePath(extremos.b.feature, proyeccion) ?? undefined} />
              {rotulos.map((r) => (
                <g key={r.clase} className={`mon-sub-mapa-ump ${r.clase}`}>
                  <rect x={r.x - (r.w / 2) * upp} y={r.y - (ALTO_ROTULO / 2) * upp} width={r.w * upp} height={ALTO_ROTULO * upp} rx={6 * upp} style={{ strokeWidth: 1.5 * upp }} />
                  <text x={r.x} y={r.y} style={{ fontSize: 12 * upp }}>{r.texto}</text>
                </g>
              ))}
            </g>
          ) : null}
        </svg>
      </div>
      <figcaption className="mon-sub-mapa-pie">
        <span className="mon-sub-mapa-leyenda">
          <span className="mon-sub-leyenda-manzana mon-sub-cede">Cede</span>
          <span className="mon-sub-leyenda-manzana mon-sub-recibe">Recibe</span>
        </span>
        {cargando
          // Mientras llega la cartografía el mapa no está listo para mirarlo: la carga del kit hace esperar a la auditoría.
          ? <><CargaDeBloque label="Cargando cartografía" /><AvanceDeMapas /></>
          : extremos
            ? <span className="mon-sub-mapa-fuente" title={fuenteDelMapa(calles.atribucion)}>{fuenteDelMapa(calles.atribucion)}</span>
            : <span className="mon-sub-mapa-fuente">Las manzanas del paquete no están en la cartografía</span>}
      </figcaption>
    </figure>
  );
}
