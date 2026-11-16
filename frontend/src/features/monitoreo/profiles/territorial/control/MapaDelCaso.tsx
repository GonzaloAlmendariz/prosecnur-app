import { useCallback, useMemo, useRef } from "react";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import type { EncuadreLienzo, UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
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
  dibujarRotulosSobreElBorde,
  leerColoresDeDistancia,
} from "./dibujoJornada";
import {
  LEJOS_DE_SU_MANZANA_M,
  bordeMasCercano,
  disposicionLejana,
  franjasDelMapaLejano,
  textoDeDistancia,
  type LecturaDelCaso,
} from "./gpsJornadaModel";
import type { TramoDeDistancia } from "./recorridoModel";
import { contornosDeLimaEnElLienzo } from "./useCartografiaDeManzanas";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";

/** Lado mínimo, en metros, de lo que encuadra el mapa: una manzana sola no se ve a escala de calles sin él. */
const LADO_MINIMO_M = 260;

function conLadoMinimo(caja: Caja): Caja {
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const mx = Math.max((caja[2] - caja[0]) / 2, LADO_MINIMO_M / 2);
  const my = Math.max((caja[3] - caja[1]) / 2, LADO_MINIMO_M / 2);
  return [cx - mx, cy - my, cx + mx, cy + my];
}

/**
 * Mapa pequeño del caso en Control › Bandeja, sobre el lienzo de Monitoreo.
 * Si el GPS está a 1.2 km o menos de su manzana, encuadra el punto y la
 * manzana con la línea al borde y la distancia al medio. Si está más lejos, se
 * queda en la manzana a escala de calles y señala el punto con una cápsula
 * pegada al borde de arriba o de abajo, del lado del punto, con un plano de
 * ubicación chico en la esquina de arriba opuesta (si no caben los dos, el
 * distrito queda solo en el texto).
 */
export function MapaDelCaso({
  caso,
  lectura,
  manzana,
  piezas,
  distrito,
}: {
  caso: CasoDeUmpConGps;
  lectura: LecturaDelCaso;
  manzana: PiezaProyectada;
  piezas: readonly PiezasDistrito[];
  /** "Cae en Comas" o "Cae fuera de los distritos de Lima". */
  distrito: string;
}) {
  const punto = useMemo(() => proyectarPunto(caso.lon, caso.lat), [caso.lat, caso.lon]);
  const lejos = (lectura.metros ?? 0) > LEJOS_DE_SU_MANZANA_M;
  const texto = textoDeDistancia(lectura.metros);

  const encuadre = useMemo((): EncuadreLienzo | null => {
    const caja = lejos || !punto ? manzana.caja : cajaQueAbarca([manzana.caja], [punto]);
    if (!caja) return null;
    // Lejos, la manzana y su rótulo se encuadran entre las franjas del plano y de la cápsula: nada los tapa.
    const norte = punto != null && punto[1] < (manzana.caja[1] + manzana.caja[3]) / 2;
    return { caja: conLadoMinimo(caja), clave: `caso:${caso.id}:${lejos ? "lejos" : "cerca"}`, pad: 0.2, ...(lejos ? { franjas: franjasDelMapaLejano(norte) } : {}) };
  }, [caso.id, lejos, manzana.caja, punto]);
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
    dibujarRotulosSobreElBorde(ctx, pincel, [{ x: (manzana.caja[0] + manzana.caja[2]) / 2, arriba: manzana.caja[1], texto: lectura.manzana }]);
    if (!punto) return;
    const borde = bordeMasCercano(manzana.anillos, punto[0], punto[1]);
    if (!lejos) {
      if (borde && borde.d > 0) dibujarLineaAlBorde(ctx, pincel, { desde: punto, hasta: [borde.x, borde.y], color: color(), texto });
      const [x, y] = util.aPantalla(punto[0], punto[1]);
      dibujarMarcador(ctx, x, y, "", color(), colores, { r: 9, fuente: colores.fuente });
      return;
    }
    if (!borde) return;
    const { w, h } = util.tamano;
    const origen = util.aPantalla(borde.x, borde.y);
    const lejano = util.aPantalla(punto[0], punto[1]);
    const linea1 = `${texto} de su manzana`;
    const ancho = Math.min(w - 20, anchoDeCapsula(ctx, colores.fuente, linea1, distrito));
    const angulo = Math.atan2(lejano[1] - origen[1], lejano[0] - origen[0]);
    const { capsula, plano } = disposicionLejana({ ancho: w, alto: h, libreAbajo: util.libreAbajo, anchoCapsula: ancho, angulo });
    dibujarCapsulaAlBorde(ctx, colores, { origen, centro: [capsula.x, capsula.y], angulo, ancho, color: color(), linea1, linea2: distrito });
    if (plano) dibujarPlanoDeUbicacion(ctx, colores, { rect: plano, contornos: contornosDeLimaEnElLienzo(), manzana: ancla, punto, color: color() });
  }, [ancla, color, distrito, lectura.manzana, lejos, manzana, punto, texto]);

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
