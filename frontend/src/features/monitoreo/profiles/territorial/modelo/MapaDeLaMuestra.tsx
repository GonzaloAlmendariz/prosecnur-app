import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MonitoreoTerritorialDashboard, TerritorialBlockProgress } from "../../../../../api/client";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt, nombreDeDistrito } from "../rotulos";
import { LIMA_DISTRICT_FEATURES, selectTerritorialMapFeatures } from "../TerritorialRouteCoverageAtlas";
import { centroDeManzana } from "../avance/mapaModel";
import { useCartografiaDelMapa } from "../avance/useCartografiaDelMapa";
import { cajaProyectada, candidatosDeCaja, ubicarRotulos } from "./rotulosDelMapa";
import { encuadrar, manzanasDelMapa, reemplazosEnUso, trazoDe, verticesDe } from "./mapaDeLaMuestraModel";
import { enumerar } from "../../../../../lib/enumerar";
import { marcoDePantalla, type CajaPx } from "../mapa/callesDelMapa";
import { FondoDeCalles, RotulosDeCalles } from "../mapa/CapasDeCalles";
import { useCapaDeCalles, useTamanoDeSvg } from "../mapa/useCallesDelMapa";

/** Ancho del lienzo en unidades del SVG; el alto sigue la proporción de la tarjeta. */
const ANCHO = 1000;
const MARGEN = 36;

/**
 * Lo que mide el lienzo en pantalla, para que el encuadre llene la tarjeta en
 * vez de quedar con la proporción fija del atlas (antes, media tarjeta vacía).
 */
function useProporcion(): [RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [proporcion, setProporcion] = useState(0.62);
  useEffect(() => {
    const nodo = ref.current;
    if (!nodo || typeof ResizeObserver === "undefined") return;
    const medir = () => {
      const { width, height } = nodo.getBoundingClientRect();
      if (width > 0 && height > 0) setProporcion((previa) => (Math.abs(previa - height / width) > 0.01 ? height / width : previa));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);
  return [ref, proporcion];
}

/**
 * Las manzanas de la muestra sobre Lima (territorial.md §3.5): titulares con
 * relleno y, como anillo, sólo los reemplazos que hoy cubren a su titular. Los
 * demás distritos de Lima Metropolitana van tenues, para ubicarse, y las vías
 * expresas y avenidas de los distritos de la muestra, con su nombre, dicen dónde
 * cae cada manzana (geometría v2 de Hojas de ruta, M6). Usa la misma cartografía
 * y caché que Avance › Mapa; nada se superpone al lienzo.
 */
export function MapaDeLaMuestra({
  bloques,
  avance,
}: {
  bloques: readonly TerritorialBlockProgress[];
  avance: MonitoreoTerritorialDashboard | null;
}) {
  const [refLienzo, proporcion] = useProporcion();
  const enUso = useMemo(() => reemplazosEnUso(avance), [avance]);
  const conteo = useMemo(() => manzanasDelMapa(bloques, enUso), [bloques, enUso]);
  const ubigeos = useMemo(
    () => [...new Set(bloques.map((bloque) => normalizeRouteBlockCode(bloque.ubigeo)).filter(Boolean))],
    [bloques],
  );
  const cartografia = useCartografiaDelMapa(ubigeos, null);
  const emparejadas = useMemo(() => {
    const features = ubigeos.flatMap((ubigeo) => cartografia.base[ubigeo]?.blockMap?.geojson?.features ?? []);
    return selectTerritorialMapFeatures(features, [...conteo.visibles]);
  }, [cartografia.base, conteo.visibles, ubigeos]);
  const activos = useMemo(() => new Set(ubigeos), [ubigeos]);
  const distritos = useMemo(
    () => LIMA_DISTRICT_FEATURES.filter((feature) => activos.has(normalizeRouteBlockCode(feature.properties.ubigeo))),
    [activos],
  );
  const contexto = useMemo(
    () => LIMA_DISTRICT_FEATURES.filter((feature) => !activos.has(normalizeRouteBlockCode(feature.properties.ubigeo))),
    [activos],
  );
  const alto = Math.round(ANCHO * proporcion);
  const encuadre = useMemo(
    () => encuadrar((distritos.length ? distritos : LIMA_DISTRICT_FEATURES).flatMap((feature) => verticesDe(feature.geometry.coordinates)), ANCHO, alto, MARGEN),
    [alto, distritos],
  );
  const puntos = useMemo(() => emparejadas.flatMap((item) => {
    const centro = centroDeManzana(item.feature);
    if (!centro) return [];
    const punto = encuadre.proyectar(centro.lon, centro.lat);
    return [{ key: item.key, x: punto.x, y: punto.y, reemplazo: String(item.block.tipo_manzana).toLowerCase() === "reemplazo" }];
  }), [emparejadas, encuadre]);
  const rotulos = useMemo(() => ubicarRotulos(
    distritos.map((feature) => ({
      clave: feature.properties.ubigeo,
      texto: nombreDeDistrito(feature.properties.distrito),
      candidatos: candidatosDeCaja(
        encuadre.proyectar(feature.properties.label_lon, feature.properties.label_lat),
        cajaProyectada(feature.geometry.coordinates, encuadre.proyectar),
      ),
    })),
    puntos,
  ), [distritos, encuadre, puntos]);
  // Vías con nombre de los distritos de la muestra; los puntos y los nombres de distrito ocupan su lugar.
  const svgRef = useRef<SVGSVGElement | null>(null);
  const tamano = useTamanoDeSvg(svgRef);
  const vista = useMemo(() => ({ x: 0, y: 0, ancho: ANCHO, alto }), [alto]);
  const recorte = useMemo((): [number, number, number, number] => [-200, -200, ANCHO + 200, alto + 200], [alto]);
  const proyeccion = useMemo(() => ({ project: encuadre.proyectar, hasGeometry: true }), [encuadre]);
  const ocupadas = useMemo((): CajaPx[] => {
    const marco = marcoDePantalla(vista, tamano);
    const enPx = (x: number, y: number) => ({ x: (x - marco.x0) / marco.upp, y: (y - marco.y0) / marco.upp });
    return [
      ...puntos.map((punto) => {
        const p = enPx(punto.x, punto.y);
        return { x: p.x - 6, y: p.y - 6, w: 12, h: 12 };
      }),
      ...rotulos.map((rotulo) => {
        const p = enPx(rotulo.x, rotulo.y);
        const w = rotulo.texto.length * 7.5;
        return { x: p.x - w / 2, y: p.y - 14, w, h: 18 };
      }),
    ];
  }, [puntos, rotulos, tamano, vista]);
  const calles = useCapaDeCalles({ ubigeos, proyeccion, recorte, vista, tamano, ocupadas, manzanas: false });
  // Sin el corte de avance no se sabe qué reemplazo está en uso: la vista
  // espera a que la precarga lo deje en la caché.
  const listo = avance != null && (!cartografia.cargando || emparejadas.length > 0) && !calles.cargando;

  return (
    <div className="mon-mod-mapa-lienzo" data-audit-ready={listo ? "monitoreo-territorial-modelo-mapa" : "false"}>
      <div className="mon-mod-mapa-marco" ref={refLienzo}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${ANCHO} ${alto}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${fmt(conteo.titulares)} manzanas titulares y ${fmt(conteo.enUso)} reemplazos en uso en ${fmt(distritos.length)} distritos de Lima`}
        >
          <g className="mon-mod-mapa-contexto" aria-hidden="true">
            {contexto.map((feature) => <path key={feature.properties.ubigeo} d={trazoDe(feature.geometry, encuadre.proyectar)} />)}
          </g>
          <g className="mon-mod-mapa-distritos">
            {distritos.map((feature) => <path key={feature.properties.ubigeo} d={trazoDe(feature.geometry, encuadre.proyectar)} />)}
          </g>
          <FondoDeCalles calles={calles} />
          <RotulosDeCalles calles={calles} />
          <g>
            {puntos.map((punto) => <circle key={punto.key} cx={punto.x} cy={punto.y} r={4.5} className={punto.reemplazo ? "is-reemplazo" : "is-titular"} />)}
          </g>
          <g className="mon-mod-mapa-rotulos">
            {rotulos.map((rotulo) => <text key={rotulo.clave} x={rotulo.x} y={rotulo.y} textAnchor="middle">{rotulo.texto}</text>)}
          </g>
        </svg>
      </div>
      <footer className="mon-mod-mapa-pie">
        <span className="is-titular">Titular</span>
        {conteo.enUso ? <span className="is-reemplazo">Reemplazo en uso</span> : null}
        {conteo.reserva && !conteo.sinDatoDeUso ? <span>{fmt(conteo.reserva)} de reserva sin usar</span> : null}
        {conteo.sinDatoDeUso ? <span>Reemplazos en uso sin dato</span> : null}
        <span>Fuentes: {enumerar(["distritos PlanMet", "manzanas INEI 2017", calles.atribucion])}</span>
        {cartografia.incompleta ? <EstadoChip label="Cartografía incompleta" tone="warn" /> : null}
      </footer>
    </div>
  );
}
