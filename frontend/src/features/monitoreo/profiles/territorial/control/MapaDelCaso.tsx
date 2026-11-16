import { useCallback, useMemo, useRef } from "react";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import type { EncuadreLienzo, UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja, Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { LienzoMonitoreo, type PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { cajaQueAbarca, conMargen, proyectarPunto, type PiezaProyectada } from "../lienzo/geometria";
import { dibujarMarcador } from "../lienzo/marcador";
import {
  ALTO_DE_CAPSULA,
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
  disposicionLejana,
  franjasDelMapaLejano,
  libreSobreLaAtribucion,
  mapaDelCasoLejano,
  zonaLibre,
  type LecturaDelCaso,
} from "./gpsJornadaModel";
import { aCajaDelLienzo, cajaDeMarcador, cajasDeSegmento, colocarRotulos, type CajaOcupada } from "./rotulosDeManzana";
import type { TramoDeDistancia } from "./recorridoModel";
import { contornosDeLimaEnElLienzo } from "./useCartografiaDeManzanas";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";

/**
 * Mapa pequeño del caso en Control › Bandeja, sobre el lienzo de Monitoreo.
 * Si el punto y la manzana caben juntos a escala de calles (y el GPS está a
 * 1.2 km o menos), los encuadra con la línea al borde y la distancia al medio.
 * Si no, se queda en la manzana a escala de calles y señala el punto con una cápsula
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

  const encuadre = useMemo((): EncuadreLienzo | null => {
    const caja = lejos || !punto ? manzana.caja : cajaQueAbarca([manzana.caja], [punto]);
    if (!caja) return null;
    // Lejos, la manzana y su rótulo se encuadran entre las franjas del plano y de la cápsula: nada los tapa.
    const norte = punto != null && punto[1] < (manzana.caja[1] + manzana.caja[3]) / 2;
    // Cerca, el punto y la manzana se encuadran entre el rótulo y la escala, el zoom y la fuente de las vías.
    return { caja: conLadoMinimo(caja), clave: `caso:${caso.id}:${lejos ? "lejos" : "cerca"}`, pad: AIRE_DEL_CASO, franjas: lejos ? franjasDelMapaLejano(norte) : FRANJAS_DEL_CASO };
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
    const { w, h } = util.tamano;
    const ocupadas: CajaOcupada[] = [];
    let marcador: { x: number; y: number } | null = null;
    const borde = punto ? bordeMasCercano(manzana.anillos, punto[0], punto[1]) : null;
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
      const origen = util.aPantalla(borde.x, borde.y);
      const lejano = util.aPantalla(punto[0], punto[1]);
      const linea1 = lectura.metros == null ? "Distancia sin medir" : `${texto} de su manzana`;
      const ancho = Math.min(w - 20, anchoDeCapsula(ctx, colores.fuente, linea1, distrito));
      const angulo = Math.atan2(lejano[1] - origen[1], lejano[0] - origen[0]);
      // La cápsula no ocupa la franja de la fuente de las vías: al sur, su segunda línea quedaba bajo "Vías: INEI 2017".
      const { capsula, plano } = disposicionLejana({ ancho: w, alto: h, libreAbajo: libreSobreLaAtribucion(h, util.libreAbajo), anchoCapsula: ancho, angulo });
      dibujarCapsulaAlBorde(ctx, colores, { origen, centro: [capsula.x, capsula.y], angulo, ancho, color: color(), linea1, linea2: distrito });
      ocupadas.push(
        ...cajasDeSegmento(origen[0], origen[1], capsula.x, capsula.y),
        { x0: capsula.x - ancho / 2, y0: capsula.y - ALTO_DE_CAPSULA / 2, x1: capsula.x + ancho / 2, y1: capsula.y + ALTO_DE_CAPSULA / 2 },
      );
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
  }, [ancla, color, distrito, lectura.manzana, lectura.metros, lejos, manzana, punto, texto]);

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
