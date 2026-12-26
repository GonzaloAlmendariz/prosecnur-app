import { AvanceDeMapas } from "../../../../hojasRuta/mapa/AvanceDeMapas";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MonitoreoTerritorialDashboard, TerritorialBlockProgress } from "../../../../../api/client";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt, nombreDeDistrito } from "../rotulos";
import { LIMA_DISTRICT_FEATURES, selectTerritorialMapFeatures } from "../TerritorialRouteCoverageAtlas";
import { contornosDeCobertura, type ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import { useContornosRegiones } from "../../../../hojasRuta/mapa/territorio/useContornosRegiones";
import { LIMA, regionesDe } from "../../../../hojasRuta/mapa/territorio/ciudades";
import { proyectarLonLat } from "../../../../hojasRuta/mapa/lienzo/camara";
import { OTRAS, cajaEnSvg, encuadrarMundo, trazoDeContorno, ubigeosDeContexto, type CiudadDeLaMuestra } from "./ciudadesDeLaMuestra";
import { centroDeManzana } from "../avance/mapaModel";
import { useCartografiaDelMapa } from "../avance/useCartografiaDelMapa";
import { candidatosDeCaja, ubicarRotulos } from "./rotulosDelMapa";
import { manzanasDelMapa, reemplazosEnUso } from "./mapaDeLaMuestraModel";
import { enumerar } from "../../../../../lib/enumerar";
import { marcoDePantalla, type CajaPx } from "../mapa/callesDelMapa";
import { FondoDeCalles, RotulosDeCalles } from "../mapa/CapasDeCalles";
import { useCapaDeCalles, useTamanoDeSvg } from "../mapa/useCallesDelMapa";

let contornosLima: ContornoDistrito[] | null = null;
function contornosDeLima(): ContornoDistrito[] {
  return (contornosLima ??= contornosDeCobertura({ features: LIMA_DISTRICT_FEATURES }));
}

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
 * Las manzanas de la muestra sobre su ciudad (territorial.md §3.5; en un
 * estudio de varias ciudades, la elegida en Metas, N39): titulares con
 * relleno y, como anillo, sólo los reemplazos que hoy cubren a su titular. Los
 * demás distritos de Lima Metropolitana van tenues, para ubicarse, y las vías
 * expresas y avenidas de los distritos de la muestra, con su nombre, dicen dónde
 * cae cada manzana (geometría v2 de Hojas de ruta, M6). Usa la misma cartografía
 * y caché que Avance › Mapa; nada se superpone al lienzo.
 */
export function MapaDeLaMuestra({
  bloques,
  avance,
  ciudad,
}: {
  bloques: readonly TerritorialBlockProgress[];
  avance: MonitoreoTerritorialDashboard | null;
  /** En un estudio de varias ciudades, la que se mira; sin ella, la muestra entera (una ciudad). */
  ciudad: CiudadDeLaMuestra | null;
}) {
  const [refLienzo, proporcion] = useProporcion();
  const enUso = useMemo(() => reemplazosEnUso(avance), [avance]);
  const bloquesVistos = useMemo(() => {
    if (!ciudad) return bloques;
    const propios = new Set(ciudad.ubigeos);
    return bloques.filter((bloque) => propios.has(normalizeRouteBlockCode(bloque.ubigeo)));
  }, [bloques, ciudad]);
  const conteo = useMemo(() => manzanasDelMapa(bloquesVistos, enUso), [bloquesVistos, enUso]);
  const ubigeos = useMemo(
    () => [...new Set(bloquesVistos.map((bloque) => normalizeRouteBlockCode(bloque.ubigeo)).filter(Boolean))],
    [bloquesVistos],
  );
  const cartografia = useCartografiaDelMapa(ubigeos, null);
  const emparejadas = useMemo(() => {
    const features = ubigeos.flatMap((ubigeo) => cartografia.base[ubigeo]?.blockMap?.geojson?.features ?? []);
    return selectTerritorialMapFeatures(features, [...conteo.visibles]);
  }, [cartografia.base, conteo.visibles, ubigeos]);
  // Lima y Callao con el contorno de PlanMet que trae la app; otra ciudad, con los de su región.
  const regiones = useMemo(() => (ciudad && ciudad.codigo !== LIMA && ciudad.codigo !== OTRAS ? regionesDe([ciudad.codigo]) : []), [ciudad]);
  const regionales = useContornosRegiones(regiones);
  const contornos = useMemo(() => (regiones.length ? regionales.contornos : contornosDeLima()), [regionales.contornos, regiones.length]);
  const activos = useMemo(() => new Set(ubigeos), [ubigeos]);
  const distritos = useMemo(() => contornos.filter((contorno) => activos.has(normalizeRouteBlockCode(contorno.ubigeo))), [activos, contornos]);
  const contexto = useMemo(() => {
    if (!regiones.length) return contornos.filter((contorno) => !activos.has(normalizeRouteBlockCode(contorno.ubigeo)));
    const vecinos = ubigeosDeContexto(ciudad);
    return contornos.filter((contorno) => vecinos.has(normalizeRouteBlockCode(contorno.ubigeo)));
  }, [activos, ciudad, contornos, regiones.length]);
  const alto = Math.round(ANCHO * proporcion);
  // Sin contornos de la ciudad (la región no llegó o no está en el índice) se encuadra sobre las manzanas.
  const cajasDeManzanas = useMemo(() => emparejadas.flatMap((item) => {
    const centro = centroDeManzana(item.feature);
    if (!centro) return [];
    const [x, y] = proyectarLonLat(centro.lon, centro.lat);
    return [[x - 150, y - 150, x + 150, y + 150] as const];
  }), [emparejadas]);
  const encuadre = useMemo(
    () => encuadrarMundo(distritos.length ? distritos.map((contorno) => contorno.caja) : cajasDeManzanas, ANCHO, alto, MARGEN),
    [alto, cajasDeManzanas, distritos],
  );
  const puntos = useMemo(() => emparejadas.flatMap((item) => {
    const centro = centroDeManzana(item.feature);
    if (!centro) return [];
    const punto = encuadre.proyectar(centro.lon, centro.lat);
    return [{ key: item.key, x: punto.x, y: punto.y, reemplazo: String(item.block.tipo_manzana).toLowerCase() === "reemplazo" }];
  }), [emparejadas, encuadre]);
  // El distrito con más manzanas pone su nombre primero; el que no encuentra sitio sin pisar otro nombre se calla.
  const manzanasPorUbigeo = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const bloque of conteo.visibles) {
      const clave = normalizeRouteBlockCode(bloque.ubigeo);
      cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
    }
    return cuenta;
  }, [conteo.visibles]);
  const rotulos = useMemo(() => ubicarRotulos(
    [...distritos]
      .sort((a, b) => (manzanasPorUbigeo.get(normalizeRouteBlockCode(b.ubigeo)) ?? 0) - (manzanasPorUbigeo.get(normalizeRouteBlockCode(a.ubigeo)) ?? 0))
      .map((contorno) => ({
        clave: contorno.ubigeo,
        texto: nombreDeDistrito(contorno.nombre),
        candidatos: candidatosDeCaja(encuadre.mundo(contorno.rotulo[0], contorno.rotulo[1]), cajaEnSvg(contorno.caja, encuadre)),
      })),
    puntos,
    { callarSiChoca: true },
  ), [distritos, encuadre, manzanasPorUbigeo, puntos]);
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
  const listo = avance != null && (!cartografia.cargando || emparejadas.length > 0) && !calles.cargando && !regionales.cargando.length;

  return (
    <div className="mon-mod-mapa-lienzo" data-audit-ready={listo ? "monitoreo-territorial-modelo-mapa" : "false"}>
      <div className="mon-mod-mapa-marco" ref={refLienzo}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${ANCHO} ${alto}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${fmt(conteo.titulares)} manzanas titulares y ${fmt(conteo.enUso)} reemplazos en uso en ${fmt(distritos.length)} distritos de ${ciudad?.nombre ?? "la muestra"}`}
        >
          <g className="mon-mod-mapa-contexto" aria-hidden="true">
            {contexto.map((contorno) => <path key={contorno.ubigeo} d={trazoDeContorno(contorno, encuadre)} fillRule="evenodd" />)}
          </g>
          <g className="mon-mod-mapa-distritos">
            {distritos.map((contorno) => <path key={contorno.ubigeo} d={trazoDeContorno(contorno, encuadre)} fillRule="evenodd" />)}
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
        <span>Fuentes: {enumerar([regiones.length ? "huella urbana INEI" : "distritos PlanMet", "manzanas INEI 2017", calles.atribucion])}</span>
        <AvanceDeMapas />
        {cartografia.incompleta ? <EstadoChip label="Cartografía incompleta" tone="warn" /> : null}
        {regionales.fallidas.length ? <EstadoChip label="Sin contornos de distrito" tone="warn" /> : null}
      </footer>
    </div>
  );
}
