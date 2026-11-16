import { useCallback, useMemo, useRef } from "react";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import type { EncuadreLienzo, UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import { encuadre as encuadreDeCamara, type Caja, type Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { LienzoMonitoreo, type PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { cajaQueAbarca, conMargen, proyectarPunto, type PiezaProyectada } from "../lienzo/geometria";
import { dibujarMarcador } from "../lienzo/marcador";
import {
  anchoDeCapsula,
  dibujarCapsulaAlBorde,
  dibujarLineaAlBorde,
  dibujarManzanasTrabajadas,
  dibujarPlanoDeUbicacion,
  dibujarRotulosDeManzana,
  leerColoresDeDistancia,
  rotulosEnPantalla,
} from "./dibujoJornada";
import {
  AIRE_DEL_CASO,
  FRANJAS_DEL_CASO,
  bordeMasCercano,
  conLadoMinimo,
  libreSobreLaAtribucion,
  mapaDelCasoLejano,
  zonaLibre,
  type LecturaDelCaso,
} from "./gpsJornadaModel";
import { cajaDeLaCapsula, colocarPlano, manzanaConAire, planearCasoLejano, rectoDeLaCapsula, salidaDelRayo } from "./capsulaDelCaso";
import { aCajaDelLienzo, cajaDeMarcador, cajasDeSegmento, colocarRotulos, type CajaOcupada } from "./rotulosDeManzana";
import type { TramoDeDistancia } from "./recorridoModel";
import { contornosDeLimaEnElLienzo } from "./useCartografiaDeManzanas";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";

/** Ancho de la cápsula antes de tener el lienzo: con un Canvas aparte y la fuente del documento. */
function medirCapsula(linea1: string, linea2: string): number {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) return anchoDeCapsula(ctx, getComputedStyle(document.body).fontFamily || "system-ui, sans-serif", linea1, linea2);
  } catch {
    // Sin Canvas (los tests): se estima por el largo del texto.
  }
  return Math.max(linea1.length, linea2.length) * 7 + 60;
}

/**
 * Mapa pequeño del caso en Control › Bandeja, sobre el lienzo de Monitoreo.
 * Si el punto y la manzana caben juntos a escala de calles (y el GPS está a
 * 1.2 km o menos), los encuadra con la línea al borde y la distancia al medio.
 * Si no, se queda en la manzana a escala de calles y señala el punto con una
 * cápsula al borde del mapa, sobre el rumbo de la manzana al punto, con un plano
 * de ubicación chico en una esquina de arriba (`capsulaDelCaso.ts`). La cámara
 * deja la manzana del lado opuesto al rumbo: ni la cápsula ni el plano la tapan.
 */
export function MapaDelCaso({
  caso,
  lectura,
  manzana,
  piezas,
  distrito,
  tamano,
}: {
  caso: CasoDeUmpConGps;
  lectura: LecturaDelCaso;
  manzana: PiezaProyectada;
  piezas: readonly PiezasDistrito[];
  /** "Cae en Comas" o "Cae fuera de los distritos de Lima". */
  distrito: string;
  /** Tamaño del mapa en pantalla: decide si el punto y la manzana caben juntos a escala de calles. */
  tamano: Tamano | null;
}) {
  const punto = useMemo(() => proyectarPunto(caso.lon, caso.lat), [caso.lat, caso.lon]);
  // Sin la cifra del motor ("Sin medir"), el encuadre decide con la geometría; la cifra no se muestra.
  const metrosDelEncuadre = useMemo(
    () => lectura.metros ?? (punto ? bordeMasCercano(manzana.anillos, punto[0], punto[1])?.d ?? 0 : 0),
    [lectura.metros, manzana.anillos, punto],
  );
  const cajaCerca = punto ? cajaQueAbarca([manzana.caja], [punto]) : null;
  const lejos = mapaDelCasoLejano(metrosDelEncuadre, cajaCerca, tamano);
  const texto = lectura.texto;

  const borde = useMemo(() => (punto ? bordeMasCercano(manzana.anillos, punto[0], punto[1]) : null), [manzana.anillos, punto]);
  const linea1 = lectura.metros == null ? "Distancia sin medir" : `${texto} de su manzana`;
  // Lejos: dónde van la manzana, la cápsula y el plano, y con eso la cámara (`planearCasoLejano`).
  const plan = useMemo(() => {
    if (!lejos || !punto || !borde || !tamano || tamano.w <= 0 || tamano.h <= 0) return null;
    const s0 = encuadreDeCamara(conLadoMinimo(manzana.caja), tamano, AIRE_DEL_CASO, 0, FRANJAS_DEL_CASO).s;
    const anchoCapsula = Math.min(tamano.w - 20, medirCapsula(linea1, distrito));
    const angulo = Math.atan2(punto[1] - borde.y, punto[0] - borde.x);
    const [x0, y0, x1, y1] = manzana.caja;
    const elegido = planearCasoLejano({
      ancho: tamano.w,
      alto: tamano.h,
      techoDeLaCapsula: libreSobreLaAtribucion(tamano.h, undefined),
      pieDeLaManzana: tamano.h - FRANJAS_DEL_CASO.abajo,
      anchoCapsula,
      angulo,
      manzana: { x0: (x0 - borde.x) * s0, y0: (y0 - borde.y) * s0, x1: (x1 - borde.x) * s0, y1: (y1 - borde.y) * s0 },
    });
    return elegido ? { ...elegido, s: s0 * elegido.zoom } : null;
  }, [borde, distrito, lejos, linea1, manzana.caja, punto, tamano]);

  const encuadre = useMemo((): EncuadreLienzo | null => {
    if (plan && borde && tamano) {
      // La caja que, encuadrada sin aire ni franjas, deja el borde de la manzana en `plan.origen` a la escala del plan.
      const cx = borde.x - (plan.origen.x - tamano.w / 2) / plan.s;
      const cy = borde.y - (plan.origen.y - tamano.h / 2) / plan.s;
      const mx = tamano.w / 2 / plan.s;
      const my = tamano.h / 2 / plan.s;
      const clave = `caso:${caso.id}:lejos:${tamano.w}x${tamano.h}:${Math.round(plan.origen.x)},${Math.round(plan.origen.y)}`;
      return { caja: [cx - mx, cy - my, cx + mx, cy + my], clave, pad: 0 };
    }
    const caja = lejos || !punto ? manzana.caja : cajaQueAbarca([manzana.caja], [punto]);
    if (!caja) return null;
    // Cerca, el punto y la manzana se encuadran entre el rótulo y la escala, el zoom y la fuente de las vías.
    return { caja: conLadoMinimo(caja), clave: `caso:${caso.id}:${lejos ? "lejos" : "cerca"}`, pad: AIRE_DEL_CASO, franjas: FRANJAS_DEL_CASO };
  }, [borde, caso.id, lejos, manzana.caja, plan, punto, tamano]);
  const limite = useMemo((): { caja: Caja; pad: number } | null => {
    const caja = cajaQueAbarca([manzana.caja], lejos || !punto ? [] : [punto]);
    return caja ? { caja: conMargen(caja, 1500), pad: 0.05 } : null;
  }, [lejos, manzana.caja, punto]);

  const ancla = useMemo((): readonly [number, number] => [(manzana.caja[0] + manzana.caja[2]) / 2, (manzana.caja[1] + manzana.caja[3]) / 2], [manzana.caja]);
  const coloresDeDistancia = useRef<Record<TramoDeDistancia, string> | null>(null);
  const color = useCallback(() => (coloresDeDistancia.current ??= leerColoresDeDistancia())[lectura.tramo], [lectura.tramo]);

  const mundo = useCallback((ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => {
    dibujarManzanasTrabajadas(ctx, util, colores, [manzana]);
  }, [manzana]);

  const encima = useCallback((ctx: CanvasRenderingContext2D, pincel: PincelDelLienzo) => {
    const { util, colores } = pincel;
    const { w, h } = util.tamano;
    const ocupadas: CajaOcupada[] = [];
    let marcador: { x: number; y: number } | null = null;
    if (punto && !lejos) {
      const [x, y] = util.aPantalla(punto[0], punto[1]);
      marcador = { x, y };
      // La cifra de la línea esquiva el marcador del punto y queda en la zona libre (sin escala, zoom ni fuente).
      const delMarcador = cajaDeMarcador(x, y);
      if (borde && borde.d > 0) {
        ocupadas.push(...dibujarLineaAlBorde(ctx, pincel, { desde: punto, hasta: [borde.x, borde.y], color: color(), texto: lectura.metros == null ? "" : texto, zona: zonaLibre(w, h, libreSobreLaAtribucion(h, util.libreAbajo)), ocupadas: [delMarcador] }));
      }
      ocupadas.push(delMarcador);
    } else if (punto && borde) {
      const [ox, oy] = util.aPantalla(borde.x, borde.y);
      const ancho = Math.min(w - 20, anchoDeCapsula(ctx, colores.fuente, linea1, distrito));
      // El rumbo real de la manzana al punto: la línea, la cápsula y su flecha van sobre él.
      const angulo = Math.atan2(punto[1] - borde.y, punto[0] - borde.x);
      const recto = rectoDeLaCapsula(w, libreSobreLaAtribucion(h, util.libreAbajo), ancho);
      const centro = salidaDelRayo(ox, oy, angulo, recto)
        ?? { x: Math.min(recto.x1, Math.max(recto.x0, ox)), y: Math.min(recto.y1, Math.max(recto.y0, oy)) };
      const capsula = cajaDeLaCapsula(centro, ancho);
      const [mx0, my0] = util.aPantalla(manzana.caja[0], manzana.caja[1]);
      const [mx1, my1] = util.aPantalla(manzana.caja[2], manzana.caja[3]);
      const plano = colocarPlano(w, capsula, manzanaConAire({ x0: Math.min(mx0, mx1), y0: Math.min(my0, my1), x1: Math.max(mx0, mx1), y1: Math.max(my0, my1) }));
      dibujarCapsulaAlBorde(ctx, colores, { origen: [ox, oy], centro: [centro.x, centro.y], angulo, ancho, color: color(), linea1, linea2: distrito });
      ocupadas.push(...cajasDeSegmento(ox, oy, centro.x, centro.y), capsula);
      if (plano) {
        dibujarPlanoDeUbicacion(ctx, colores, { rect: plano, contornos: contornosDeLimaEnElLienzo(), manzana: ancla, punto, color: color() });
        ocupadas.push({ x0: plano.x, y0: plano.y, x1: plano.x + plano.w, y1: plano.y + plano.h });
      }
    }
    // El rótulo de la manzana esquiva el punto, la línea, su cifra, la cápsula y el plano; va bajo el marcador.
    const rotulos = colocarRotulos(rotulosEnPantalla(ctx, pincel, [{ caja: manzana.caja, texto: lectura.manzana }]), ocupadas, zonaLibre(w, h, util.libreAbajo));
    dibujarRotulosDeManzana(ctx, colores, rotulos);
    // Los nombres de las calles esquivan los rótulos de manzana y las líneas (los marcadores ya van con `registrar`).
    for (const caja of [...ocupadas, ...rotulos.map((rotulo) => rotulo.caja)]) pincel.ocupar(aCajaDelLienzo(caja));
    if (marcador) dibujarMarcador(ctx, marcador.x, marcador.y, "", color(), colores, { r: 9, fuente: colores.fuente });
  }, [ancla, borde, color, distrito, lectura.manzana, lectura.metros, lejos, linea1, manzana, punto, texto]);

  return (
    <LienzoMonitoreo
      ariaLabel={`Distancia del formulario a la manzana de su UMP: ${texto}. ${distrito}.`}
      piezas={piezas}
      encuadre={encuadre}
      limite={limite}
      dibujarMundo={mundo}
      dibujarEncima={encima}
      anclaZoom={ancla}
    />
  );
}
