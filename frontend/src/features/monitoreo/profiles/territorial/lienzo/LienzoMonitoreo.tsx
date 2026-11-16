import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LienzoMapa, type EncuadreLienzo, type UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { Pieza, PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { agruparVias } from "../../../../hojasRuta/mapa/lienzo/calles";
import { cajaVisible } from "../../../../hojasRuta/mapa/lienzo/camara";
import { dibujarAtribucion } from "../../../../hojasRuta/mapa/lienzo/limites";
import { atribucionCalles } from "../../../../hojasRuta/mapa/territorio/dibujoVistaDistrito";
import { leerColoresDelRecorrido, type ColoresDelRecorrido } from "./colores";
import { cajaDeObjetivo, objetivoEn, RADIO_DE_CLIC, RESERVA_DE_BORDES, type CajaEnPantalla, type ObjetivoDeClic } from "./separar";
import { dibujarRotulosCallesSinPisar } from "./rotulosDeCalles";
import { dentroDeAnillos } from "./geometria";
import { aplicarReservaDelPie } from "./pieDelLienzo";
import { useRuedaDelLienzo } from "./ruedaDelLienzo";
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
 *   Hojas de ruta, y la fuente de las vías. Los nombres van DEBAJO de lo que
 *   se dibuja encima y se apartan de ello: lo de encima se pinta primero en
 *   una capa aparte, que registra sus marcadores y rótulos (`registrar`,
 *   `ocupar`); los nombres se colocan sin pisar esas cajas y la capa se
 *   compone después, encima;
 * - el borde de las manzanas del fondo, más marcado que el gris tenue de la
 *   capa "Calles" de Hojas de ruta, que en Monitoreo casi no se veía;
 * - el recorte a un contorno (`recorte`, el del distrito): fuera de él no se
 *   ven calles, manzanas ni nombres, sólo el fondo (`dibujarFondo`), como en
 *   el diseño. La capa base de Hojas de ruta pinta todo lo que trae la pieza;
 *   el recorte lo tapa encima de ella y antes de `dibujarMundo`.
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
  /** Una caja de pantalla ocupada por un rótulo propio: los nombres de las calles no se le montan. */
  ocupar: (caja: CajaEnPantalla) => void;
};

/** Hasta cuántas manzanas visibles se les marca el borde en cada cuadro (más allá, el costo no compensa). */
const MANZANAS_CON_BORDE = 6000;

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
  /** Contorno al que se recorta el dibujo de calles, manzanas y nombres; `null`, sin recorte. */
  recorte?: Pieza | null;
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
  recorte = null,
}: Props) {
  const distritos = useMemo((): readonly PiezasDistrito[] => (!piezas ? [] : Array.isArray(piezas) ? piezas : [piezas as PiezasDistrito]), [piezas]);
  // Con recorte, sólo se nombran las vías cuyo centro cae dentro del contorno; las que lo cruzan se recortan al pintar.
  const vias = useMemo(() => {
    const todas = distritos.flatMap((distrito) => distrito.vias);
    if (!recorte) return todas;
    return todas.filter((via) => dentroDeAnillos((via.caja[0] + via.caja[2]) / 2, (via.caja[1] + via.caja[3]) / 2, recorte.anillos));
  }, [distritos, recorte]);
  const fuenteCalles = distritos.find((distrito) => distrito.fuenteCalles)?.fuenteCalles ?? null;
  const longitudPorClave = useMemo(
    () => new Map(agruparVias(vias).flatMap((grupo) => grupo.vias.map((via) => [via.clave, via.longitudM] as const))),
    [vias],
  );
  const objetivos = useRef<ObjetivoDelLienzo[]>([]);
  // La rueda sola desplaza la página; el mapa se acerca con pellizco, Ctrl o Cmd, o Mayús más rueda.
  const contenedor = useRef<HTMLDivElement | null>(null);
  const [avisoDeRueda, setAvisoDeRueda] = useState(false);
  const temporizadorDeAviso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avisarRueda = useCallback(() => {
    setAvisoDeRueda(true);
    if (temporizadorDeAviso.current) clearTimeout(temporizadorDeAviso.current);
    temporizadorDeAviso.current = setTimeout(() => setAvisoDeRueda(false), 1400);
  }, []);
  useEffect(() => () => {
    if (temporizadorDeAviso.current) clearTimeout(temporizadorDeAviso.current);
  }, []);
  useRuedaDelLienzo(contenedor, avisarRueda);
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
    (ctx: CanvasRenderingContext2D, util: UtilLienzo) => {
      dibujarBordesDeManzanas(ctx, util, distritos);
      if (recorte) taparFueraDelRecorte(ctx, util, recorte, () => dibujarFondo?.(ctx, util, colores()));
      dibujarMundo?.(ctx, util, colores());
    },
    [colores, dibujarFondo, dibujarMundo, distritos, recorte],
  );
  // La capa de lo que va encima (marcadores, rótulos y tarjeta): se pinta primero para saber qué ocupa.
  const capaRef = useRef<HTMLCanvasElement | null>(null);
  const pantalla = useCallback(
    (ctx: CanvasRenderingContext2D, util: UtilLienzo) => {
      const lista: ObjetivoDelLienzo[] = [];
      const ocupadas: CajaEnPantalla[] = [];
      let otroCuadro = false;
      const capa = capaEncima(capaRef, ctx);
      const destino = capa?.ctx ?? ctx;
      dibujarEncima?.(destino, {
        util,
        colores: colores(),
        sobre: sobreClave,
        ahora: performance.now(),
        seguirAnimando: () => { otroCuadro = true; },
        registrar: (objetivo) => lista.push({ ...objetivo, r: objetivo.r ?? RADIO_DE_CLIC }),
        ocupar: (caja) => ocupadas.push(caja),
      });
      if (vias.length) {
        // Los nombres de las calles, bajo lo de encima y apartados de sus marcadores y rótulos (con la capa aparte;
        // sin ella, como antes, quedan encima de lo ya dibujado y sólo se apartan).
        const cajas = [...lista.map(cajaDeObjetivo), ...ocupadas];
        ctx.save();
        if (recorte) recortarEnPantalla(ctx, util, recorte);
        dibujarRotulosCallesSinPisar(ctx, util, vias, longitudPorClave, { arriba: RESERVA_DE_BORDES.arriba, abajo: RESERVA_DE_BORDES.abajo }, cajas);
        ctx.restore();
      }
      if (capa) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(capa.lienzo, 0, 0);
        ctx.restore();
      }
      objetivos.current = lista;
      // La leyenda se limita a lo que deja el pie (escala y zoom) con la escala de este cuadro; si cambió de ancho,
      // otro cuadro vuelve a medir el borde libre de abajo.
      const raiz = (ctx.canvas as HTMLCanvasElement | undefined)?.parentElement;
      if (raiz && aplicarReservaDelPie(raiz, util.camara.s)) otroCuadro = true;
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
    [alPintar, colores, cuadro, dibujarEncima, fuenteCalles, longitudPorClave, recorte, sobreClave, vias],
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
    <div ref={contenedor} className="mon-lienzo-rueda">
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
      rotuloCursor={sobre ? sobre.rotulo : avisoDeRueda ? AVISO_DE_RUEDA : null}
    />
    </div>
  );
}

const AVISO_DE_RUEDA = "Para acercar el mapa, pellizca o usa Mayús más la rueda";

/**
 * La capa de encima, del tamaño en píxeles del lienzo y con su misma
 * transformación (la densidad de píxeles); `null` donde no hay Canvas (tests).
 */
function capaEncima(ref: { current: HTMLCanvasElement | null }, ctx: CanvasRenderingContext2D): { lienzo: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const base = ctx.canvas as HTMLCanvasElement | undefined;
  if (!base || typeof document === "undefined") return null;
  const lienzo = (ref.current ??= document.createElement("canvas"));
  if (lienzo.width !== base.width) lienzo.width = base.width;
  if (lienzo.height !== base.height) lienzo.height = base.height;
  const propio = lienzo.getContext("2d");
  if (!propio || typeof ctx.getTransform !== "function") return null;
  propio.setTransform(1, 0, 0, 1, 0, 0);
  propio.clearRect(0, 0, lienzo.width, lienzo.height);
  propio.setTransform(ctx.getTransform());
  return { lienzo, ctx: propio };
}

/**
 * El borde de las manzanas visibles, en metros del mundo: la capa "Calles" de
 * Hojas de ruta las pinta en un gris casi igual al fondo y sin borde, y en el
 * recorrido no se distinguía una cuadra de la siguiente. Un borde fino del
 * tono de manzana de Hojas de ruta y un velo apenas más oscuro en el relleno,
 * ambos más tenues cuanto más lejos.
 */
function dibujarBordesDeManzanas(ctx: CanvasRenderingContext2D, u: UtilLienzo, distritos: readonly PiezasDistrito[]) {
  if (!distritos.length || u.camara.s < 0.05) return;
  const vista = cajaVisible(u.camara, u.tamano);
  const visibles = distritos.flatMap((distrito) => distrito.manzanas.filter((manzana) => manzana.caja[0] < vista[2] && manzana.caja[2] > vista[0] && manzana.caja[1] < vista[3] && manzana.caja[3] > vista[1]));
  if (!visibles.length || visibles.length > MANZANAS_CON_BORDE) return;
  const cerca = Math.max(0, Math.min(1, (u.camara.s - 0.05) / 0.35));
  ctx.save();
  ctx.fillStyle = u.colores.manzanaBorde;
  ctx.globalAlpha = 0.03 + 0.02 * cerca;
  for (const manzana of visibles) ctx.fill(u.trazo(manzana), "evenodd");
  ctx.strokeStyle = u.colores.manzanaBorde;
  ctx.globalAlpha = 0.12 + 0.12 * cerca;
  ctx.lineWidth = 0.9 * u.px;
  ctx.lineJoin = "round";
  for (const manzana of visibles) ctx.stroke(u.trazo(manzana));
  ctx.restore();
}

/**
 * Tapa, en metros del mundo, lo que la capa base pintó fuera del contorno: el
 * fondo del lienzo y, encima, lo que la sección pone de fondo (los distritos
 * vecinos). Dentro del contorno no toca nada.
 */
function taparFueraDelRecorte(ctx: CanvasRenderingContext2D, u: UtilLienzo, recorte: Pieza, fondo: () => void) {
  if (typeof Path2D === "undefined") return;
  const fuera = new Path2D();
  if (typeof fuera.addPath !== "function") return;
  const [x0, y0, x1, y1] = cajaVisible(u.camara, u.tamano);
  const margen = Math.max(x1 - x0, y1 - y0);
  fuera.rect(x0 - margen, y0 - margen, x1 - x0 + 2 * margen, y1 - y0 + 2 * margen);
  fuera.addPath(u.trazo(recorte));
  ctx.save();
  ctx.clip(fuera, "evenodd");
  ctx.fillStyle = u.colores.fondo;
  ctx.fillRect(x0 - margen, y0 - margen, x1 - x0 + 2 * margen, y1 - y0 + 2 * margen);
  fondo();
  ctx.restore();
}

/** Recorta lo que sigue (en pantalla) al contorno, que está en metros del mundo. */
function recortarEnPantalla(ctx: CanvasRenderingContext2D, u: UtilLienzo, recorte: Pieza) {
  if (typeof ctx.getTransform !== "function") return;
  const base = ctx.getTransform();
  const { camara: c, tamano: t } = u;
  ctx.transform(c.s, 0, 0, c.s, t.w / 2 - c.x * c.s, t.h / 2 - c.y * c.s);
  ctx.clip(u.trazo(recorte), "evenodd");
  ctx.setTransform(base);
}
