import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LienzoMapa, type EncuadreLienzo, type UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { agruparVias } from "../../../../hojasRuta/mapa/lienzo/calles";
import { dibujarRotulosCalles } from "../../../../hojasRuta/mapa/lienzo/trazoCalles";
import { dibujarAtribucion } from "../../../../hojasRuta/mapa/lienzo/limites";
import { atribucionCalles } from "../../../../hojasRuta/mapa/territorio/dibujoVistaDistrito";
import { leerColoresDelRecorrido, type ColoresDelRecorrido } from "./colores";
import { objetivoEn, RADIO_DE_CLIC, RESERVA_DE_BORDES, type ObjetivoDeClic } from "./separar";
import "./lienzoMonitoreo.css";

/**
 * Adaptador de Monitoreo sobre `LienzoMapa` de Hojas de ruta (mismo motor
 * Canvas, cámara con vuelo, rueda, arrastre y límite). Lo que Hojas de ruta no
 * trae y Monitoreo necesita vive aquí, sin tocar el lienzo:
 *
 * - objetivos de clic en PANTALLA: quien dibuja registra cada marcador con su
 *   radio (18 px por defecto) y el clic se resuelve contra ellos antes que
 *   contra lo de abajo, a cualquier zoom;
 * - el rótulo junto al cursor con lo que hay bajo el puntero;
 * - los nombres de las calles por jerarquía, como la vista de distrito de
 *   Hojas de ruta, y la fuente de las vías.
 */

export type ObjetivoDelLienzo = ObjetivoDeClic & {
  /** Lo que dice el rótulo junto al cursor. */
  rotulo: ReactNode;
  accion: () => void;
};

export type PincelDelLienzo = {
  util: UtilLienzo;
  colores: ColoresDelRecorrido;
  /** Clave del objetivo bajo el puntero, para resaltarlo. */
  sobre: string | null;
  /** `performance.now()` del cuadro: lo que se anima lo lee de aquí. */
  ahora: number;
  /** Pide otro cuadro: mientras algo se anima (o se desvanece) el lienzo se repinta. */
  seguirAnimando: () => void;
  registrar: (objetivo: Omit<ObjetivoDelLienzo, "r"> & { r?: number }) => void;
};

type Props = {
  ariaLabel: string;
  /**
   * Manzanas y calles de lo que se mira: un distrito, varios (una jornada que
   * cruza distritos) o `null` en el campo entero. Acepta las dos formas.
   */
  piezas: PiezasDistrito | readonly PiezasDistrito[] | null;
  encuadre: EncuadreLienzo | null;
  limite: { caja: Caja; pad?: number } | null;
  /** Bajo las manzanas, dentro de la capa base (contornos de distritos). Debe ser estable. */
  dibujarFondo?: (ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => void;
  /** En metros del mundo, encima de las manzanas (manzanas de la ruta). */
  dibujarMundo?: (ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => void;
  /** En pantalla, encima de los nombres de las calles (marcadores). */
  dibujarEncima?: (ctx: CanvasRenderingContext2D, pincel: PincelDelLienzo) => void;
  /** Sube para repintar la capa base (cambió el fondo). */
  version?: number;
  miga?: ReactNode;
  leyenda?: ReactNode;
  controles?: ReactNode;
  anclaZoom?: readonly [number, number] | null;
  className?: string;
  /** Cada cuadro pintado, con la cámara de ese cuadro (la reproducción decide si seguir al formulario). */
  alPintar?: (util: UtilLienzo) => void;
};

export function LienzoMonitoreo({
  ariaLabel,
  piezas,
  encuadre,
  limite,
  dibujarFondo,
  dibujarMundo,
  dibujarEncima,
  version = 0,
  miga,
  leyenda,
  controles,
  anclaZoom = null,
  className,
  alPintar,
}: Props) {
  const distritos = useMemo((): readonly PiezasDistrito[] => (!piezas ? [] : Array.isArray(piezas) ? piezas : [piezas as PiezasDistrito]), [piezas]);
  const vias = useMemo(() => distritos.flatMap((distrito) => distrito.vias), [distritos]);
  const fuenteCalles = distritos.find((distrito) => distrito.fuenteCalles)?.fuenteCalles ?? null;
  const longitudPorClave = useMemo(
    () => new Map(agruparVias(vias).flatMap((grupo) => grupo.vias.map((via) => [via.clave, via.longitudM] as const))),
    [vias],
  );
  const objetivos = useRef<ObjetivoDelLienzo[]>([]);
  const coloresRef = useRef<ColoresDelRecorrido | null>(null);
  const colores = useCallback(() => (coloresRef.current ??= leerColoresDelRecorrido()), []);
  const [sobre, setSobre] = useState<ObjetivoDelLienzo | null>(null);
  const sobreClave = sobre?.clave ?? null;
  // Un cuadro más por pedido: cambiar `cuadro` rehace `pantalla` y el lienzo repinta. Sólo mientras algo se anima.
  const [cuadro, setCuadro] = useState(0);
  const pedido = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pedido.current), []);

  const fondo = useCallback(
    (ctx: CanvasRenderingContext2D, util: UtilLienzo) => dibujarFondo?.(ctx, util, colores()),
    [colores, dibujarFondo],
  );
  const mundo = useCallback(
    (ctx: CanvasRenderingContext2D, util: UtilLienzo) => dibujarMundo?.(ctx, util, colores()),
    [colores, dibujarMundo],
  );
  const pantalla = useCallback(
    (ctx: CanvasRenderingContext2D, util: UtilLienzo) => {
      if (vias.length) dibujarRotulosCalles(ctx, util, vias, longitudPorClave, { arriba: RESERVA_DE_BORDES.arriba, abajo: RESERVA_DE_BORDES.abajo });
      const lista: ObjetivoDelLienzo[] = [];
      let otroCuadro = false;
      dibujarEncima?.(ctx, {
        util,
        colores: colores(),
        sobre: sobreClave,
        ahora: performance.now(),
        seguirAnimando: () => { otroCuadro = true; },
        registrar: (objetivo) => lista.push({ ...objetivo, r: objetivo.r ?? RADIO_DE_CLIC }),
      });
      objetivos.current = lista;
      alPintar?.(util);
      if (otroCuadro && !pedido.current) {
        pedido.current = requestAnimationFrame(() => {
          pedido.current = 0;
          setCuadro((n) => (n + 1) % 1_000_000);
        });
      }
      // La fuente de las vías, como la pide su licencia; la de los distritos y las manzanas va en el pie de la vista.
      const fuente = vias.length ? atribucionCalles(fuenteCalles) : "";
      if (fuente) dibujarAtribucion(ctx, util, fuente);
    },
    // `cuadro` no se lee: cambia para que el lienzo repinte el cuadro siguiente.
    [alPintar, colores, cuadro, dibujarEncima, fuenteCalles, longitudPorClave, sobreClave, vias],
  );

  const alClic = useCallback((mundoXY: [number, number], util: UtilLienzo) => {
    const [x, y] = util.aPantalla(mundoXY[0], mundoXY[1]);
    objetivoEn(objetivos.current, x, y)?.accion();
  }, []);
  const alMover = useCallback((mundoXY: [number, number] | null, util: UtilLienzo) => {
    if (!mundoXY) {
      setSobre(null);
      return;
    }
    const [x, y] = util.aPantalla(mundoXY[0], mundoXY[1]);
    const encontrado = objetivoEn(objetivos.current, x, y);
    setSobre((previo) => (previo?.clave === encontrado?.clave ? previo : encontrado));
  }, []);

  return (
    <LienzoMapa
      className={["mon-lienzo", className].filter(Boolean).join(" ")}
      distritos={distritos}
      capa="calles"
      encuadreObjetivo={encuadre}
      limiteCamara={limite}
      dibujarFondo={fondo}
      dibujarMundo={mundo}
      dibujarPantalla={pantalla}
      alClic={alClic}
      alMover={alMover}
      version={version}
      ariaLabel={ariaLabel}
      miga={miga}
      leyenda={leyenda}
      controles={controles}
      anclaZoom={anclaZoom}
      rotuloCursor={sobre ? sobre.rotulo : null}
    />
  );
}
