import { useEffect, useMemo, useRef, useState } from "react";
import { apiHojasRutaGeometria, type RangoVia } from "../../../../../api/hojasRuta";
import { esperarMapa } from "../../../../hojasRuta/mapa/preparacionDeMapas";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { piezasDeGeometria, type PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";
import {
  CAPA_VACIA,
  LETRA_VIA,
  afinDeProyeccion,
  anchoAproximado,
  atribucionDeVias,
  construirCapaDeCalles,
  cubreCalles,
  escalaDePantalla,
  grosores,
  marcoDePantalla,
  rotulosEnVista,
  type CajaPx,
  type CapaDeCalles,
  type RotuloEnVista,
  type VistaSvg,
} from "./callesDelMapa";

// Una promesa por distrito para toda la sesión: la primera lectura cuesta segundos en el backend.
const cache = new Map<string, Promise<PiezasDistrito | null>>();

function pedir(ubigeo: string): Promise<PiezasDistrito | null> {
  let p = cache.get(ubigeo);
  if (!p) {
    p = esperarMapa(ubigeo, true).then(() => apiHojasRutaGeometria(ubigeo)).then((g) => (g.ok ? piezasDeGeometria(g) : null));
    p.catch(() => cache.delete(ubigeo));
    cache.set(ubigeo, p);
  }
  return p;
}

export type CallesDelMapa = {
  /** Los distritos de Lima y Callao que ya llegaron con su geometría. */
  distritos: PiezasDistrito[];
  /** Algún distrito con calles todavía no llegó ni falló. */
  cargando: boolean;
  /** Ningún distrito pedido está en Lima o Callao: el mapa no trae calles. */
  fueraDeCobertura: boolean;
};

/**
 * La geometría v2 de Hojas de ruta (manzanas y vías en metros) de los distritos de un mapa de Monitoreo. Fuera de Lima
 * y Callao no pide nada: la app no trae calles de otras ciudades (ADR 0114 §9).
 */
export function useCallesDelMapa(ubigeos: readonly string[]): CallesDelMapa {
  const clave = [...new Set(ubigeos.filter(cubreCalles))].sort().join("|");
  const lista = useMemo(() => clave.split("|").filter(Boolean), [clave]);
  const [llegados, setLlegados] = useState<Record<string, PiezasDistrito | null>>({});
  useEffect(() => {
    let vivo = true;
    for (const ubigeo of lista) {
      pedir(ubigeo).then(
        (piezas) => vivo && setLlegados((previo) => (ubigeo in previo ? previo : { ...previo, [ubigeo]: piezas })),
        () => vivo && setLlegados((previo) => (ubigeo in previo ? previo : { ...previo, [ubigeo]: null })),
      );
    }
    return () => {
      vivo = false;
    };
  }, [lista]);
  const distritos = useMemo(() => lista.flatMap((u) => (llegados[u] ? [llegados[u] as PiezasDistrito] : [])), [lista, llegados]);
  return {
    distritos,
    cargando: lista.some((u) => !(u in llegados)),
    fueraDeCobertura: ubigeos.length > 0 && lista.length === 0,
  };
}

// ---------- La capa lista para dibujar ----------

let lienzoDeMedida: CanvasRenderingContext2D | null | undefined;

/** Ancho real del nombre con la fuente del mapa; aproximado si no hay canvas (tests). */
function medirNombre(texto: string, rango: RangoVia): number {
  if (lienzoDeMedida === undefined) {
    try {
      lienzoDeMedida = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
    } catch {
      // happy-dom no implementa canvas: se mide aproximado.
      lienzoDeMedida = null;
    }
  }
  if (!lienzoDeMedida) return anchoAproximado(texto, rango);
  lienzoDeMedida.font = `${LETRA_VIA[rango].peso} ${LETRA_VIA[rango].px}px -apple-system, system-ui, sans-serif`;
  return lienzoDeMedida.measureText(texto).width;
}

const SIN_OCUPADAS: readonly CajaPx[] = [];

export type CapaDeCallesLista = {
  capa: CapaDeCalles;
  rotulos: RotuloEnVista[];
  grosores: ReturnType<typeof grosores>;
  /** Unidades del viewBox por píxel de pantalla en la vista actual. */
  upp: number;
  /** "vías INEI 2017" o vacío si no se dibujó ninguna vía. */
  atribucion: string;
  cargando: boolean;
  fueraDeCobertura: boolean;
};

/**
 * Todo lo que un mapa SVG de Monitoreo necesita para dibujar sus calles: la capa recortada a lo que la vista puede
 * mostrar (`recorte`, caja del viewBox), los grosores del zoom actual y los rótulos sin choques. Mientras se arrastra
 * el mapa los rótulos se quedan donde estaban (están en coordenadas del viewBox, así que siguen sobre su vía).
 */
export function useCapaDeCalles(o: {
  ubigeos: readonly string[];
  proyeccion: { project: (lon: number, lat: number) => { x: number; y: number }; hasGeometry: boolean };
  recorte: Caja;
  vista: VistaSvg;
  tamano: { ancho: number; alto: number };
  /** Memorizadas por quien llama: cambiar de identidad recalcula los rótulos. */
  ocupadas?: readonly CajaPx[];
  arrastrando?: boolean;
  /** Apagada (por ejemplo, en la vista de todo el campo) no pide ni dibuja nada. */
  activa?: boolean;
  /** Con las manzanas tenues de fondo (por defecto); los mapas de distritos enteros van solo con las vías. */
  manzanas?: boolean;
}): CapaDeCallesLista {
  const activa = o.activa ?? true;
  const conManzanas = o.manzanas ?? true;
  const geo = useCallesDelMapa(activa ? o.ubigeos : []);
  const afin = useMemo(() => afinDeProyeccion(o.proyeccion), [o.proyeccion]);
  const [r0, r1, r2, r3] = o.recorte;
  const capa = useMemo(
    () => (activa && o.proyeccion.hasGeometry ? construirCapaDeCalles(geo.distritos, afin, [r0, r1, r2, r3], conManzanas) : CAPA_VACIA),
    [activa, afin, conManzanas, geo.distritos, o.proyeccion.hasGeometry, r0, r1, r2, r3],
  );
  const { vista, tamano, arrastrando } = o;
  const ocupadas = o.ocupadas ?? SIN_OCUPADAS;
  const previos = useRef<RotuloEnVista[]>([]);
  const rotulos = useMemo(() => {
    if (arrastrando) return previos.current;
    const r = rotulosEnVista(capa, afin, vista, tamano, medirNombre, ocupadas);
    previos.current = r;
    return r;
  }, [afin, arrastrando, capa, ocupadas, tamano, vista]);
  const upp = marcoDePantalla(vista, tamano).upp;
  return {
    capa,
    rotulos,
    grosores: grosores(escalaDePantalla(afin, upp), upp),
    upp,
    atribucion: atribucionDeVias(geo.distritos, capa.piezas.length > 0),
    cargando: activa && geo.cargando,
    fueraDeCobertura: geo.fueraDeCobertura,
  };
}

/** El tamaño en pantalla de un SVG (para los mapas sin zoom, cuya vista es el viewBox entero). */
export function useTamanoDeSvg(ref: { current: SVGSVGElement | null }, reobservar: unknown = null): { ancho: number; alto: number } {
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  useEffect(() => {
    const svg = ref.current;
    if (!svg || typeof ResizeObserver === "undefined") return undefined;
    const medir = () => setTamano((previo) => (previo.ancho === svg.clientWidth && previo.alto === svg.clientHeight ? previo : { ancho: svg.clientWidth, alto: svg.clientHeight }));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(svg);
    return () => observador.disconnect();
  }, [ref, reobservar]);
  return tamano;
}
