/**
 * El escenario de un recorrido (prototipo aprobado, `escenario.js`, `R.crearEscenario`): dibuja una
 * escena completa y viaja a la siguiente. Lo usan Presentar, la vista del expositor, la Lectura y la
 * copia para imprimir; en el visor publicado, las mismas vistas.
 *
 * - Escena con bloques: `EscenaDibujada` (marco constante, reparto por composición, capa de
 *   presentación y anotaciones).
 * - Escena con clase (portada, separador, cierre, metodología, texto, imagen): la maqueta de lámina
 *   de esa clase (`vista/Lamina`), dentro del mismo marco 16:9.
 * - Viaje (`vuelo.ts`): un bloque que sigue se desplaza y cambia de tamaño en esta capa, con su letra; lo que
 *   sale (bloques y textos de la escena anterior que cambian) se desvanece en una capa encima; lo que entra llega
 *   desde su lado de la página. Los textos del marco que no cambian se quedan quietos y la base del pie nunca se
 *   apaga: solo cuenta su número (`marcoQueCambia.ts`, `cifrasQueEsperan.ts`). A otra página, vista general de la
 *   página nueva y vuelo a su encuadre (`vistaGeneral.ts`). Fundido para una escena con clase, una escena que lo
 *   pide y el movimiento reducido. Quieto (miniatura, impresión): sin movimiento.
 * - La misma pregunta con el mismo filtro dibujada con otro tipo en la escena que sigue (de barras a dona, a una apilada y
 *   la vuelta): cada marca se transforma en la suya en lugar de salir y entrar (`transformacion.ts`,
 *   `transformarEntreEscenas.ts`); sin códigos que emparejen todas las respuestas, el viaje de siempre.
 * - Todo con el ritmo único del recorrido (`movimientoDelRecorrido.ts`), contado desde el disparo: lo que tarda en
 *   dibujarse la escena no retrasa el vuelo.
 *
 * - Gráfico en foco (`foco`, en Presentar de la app): los gráficos a la vista van en su zona con su marco y los demás en la
 *   repisa; entre la escena y el foco, y de un gráfico a otro, vuelan con su letra (`vueloDeFoco.ts`).
 *
 * No sabe de dónde vienen las cifras: las pide con `fuente.useCargas` (la app al motor, el visor al
 * paquete). La tarjeta de diferencias que una escena guarda llega por `fuente.useTarjeta` y se dibuja en
 * la misma columna lateral que la abierta en vivo (`lateral`, que manda si la hay): la escena se
 * reacomoda igual en la rejilla, Armar, Leer, la impresión, Presentar y el tablero publicado.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";
import { ContextoDeFormas, type FormasEnVivo } from "../vista/fichas/formasEnVivo";
import { firmaDeLaOferta, type OfertaDeForma } from "../vista/fichas/modeloDeForma";
import { pasoDeEscena, indiceDeEscenas } from "../modelo/escenas";
import type { CargaDeTarjeta } from "../modelo/tarjetaDeDiferencias";
import type { Escena } from "../modelo/tipos";
import { Lamina } from "../vista/Lamina";
import { claveDeEntrada, conCargasPorPartes, resolverEscena, type EscenaResuelta } from "./entradas";
import { ajustarEscena, cargaEn, EscenaDibujada } from "./EscenaDibujada";
import type { Resaltado } from "../modelo/contratoVista";
import { escenaDelGuion } from "../modelo/idDeEscenaViva";
import { sinCapaDePresentacion } from "../modelo/tarjetaGuardada";
import { opcionesDeLaFuente, type AccionesDeTarjeta, type CargasDeGrupos, type FocoDibujado, type FuenteDeEscenas, type OpcionDeEscena, type UsarTarjetaDeEscena } from "./fuente";
import { ANCHO_DE_LA_TARJETA, CLAVE_DE_LA_TARJETA, ENTRADA_DEL_LATERAL, type LateralDeEscena } from "./lateral";
import { ESCALA_CHICA, ZONA_DE_FOCO } from "./disposicion";
import { ANCHO_DE_ESCENA, ZONA, type Caja } from "./reparto";
import { TarjetaDeDiferencias } from "./TarjetaDeDiferencias";
import { vigiaDelDibujo, type VigiaDelDibujo } from "./cambiosDelDibujo";
import { alcanzarLoNuevo, mismaCaja, DURACION_DE_FUNDIDO_MS, DURACION_DE_SALIDA_DEL_TEXTO_MS, DURACION_DE_SALIDA_MS, DURACION_DE_VUELO_MS, ladoDeEntrada, llegadaEntre, volar, type Llegada } from "./vuelo";
import { apartarLoCruzado, firmaDelMarco, fundirLoQueCambia, piezasCruzadas, piezasIguales, piezasQueCambian, SIN_MARCO, type FirmaDelMarco, type PiezaDelMarco } from "./marcoQueCambia";
import { letrasAnotadas } from "./letraAnotada";
import { DURACION_DE_LA_VISTA_GENERAL_MS, vistaGeneralDe } from "./vistaGeneral";
import { animarSalida, cajaDesdePantalla, cambiosDeForma, cortarLetras, CURVA_DE_FOCO, leerRastro, SIN_RASTRO, volarDesdeFuera, volarLetras, volarPiezas, type Rastro, type VueloDesdeFuera } from "./vueloDeFoco";
import { paresQueSeTransforman, type ParDeTransformacion } from "./transformacion";
import { transformarEntreEscenas } from "./transformarEntreEscenas";
import "./escenario.css";

export type EscenarioProps = {
  fuente: FuenteDeEscenas;
  /** Las escenas del recorrido (`escenasDelRecorrido`). */
  escenas: readonly Escena[];
  indice: number;
  movimientoReducido: boolean;
  /** Sin movimiento entre escenas (miniatura, impresión). */
  quieto?: boolean;
  /** Miniatura: no recibe foco ni clics. */
  mini?: boolean;
  /**
   * La escena se ve a tamaño de lectura (Presentar, Leer, el publicado): la tarjeta de diferencias no baja de 10 px de
   * pantalla. Sin esto (miniatura, vista previa de Armar, impresión), la escena se ve reducida entera y la tarjeta con ella.
   */
  lectura?: boolean;
  /** Avisa si la escena ya tiene todas sus cifras (la readiness). */
  alListo?: (listo: boolean) => void;
  className?: string;
  /** El mapa del tablero en el pie de la escena (a pedido, desde Presentar). */
  mapa?: boolean;
  /** Responder en vivo: clic, toque o teclado en una opción de un gráfico de la escena. */
  alOpcion?: (opcion: OpcionDeEscena) => void;
  /** Responder en vivo: la opción marcada en cada gráfico, por id del bloque. */
  resaltados?: Readonly<Record<string, Resaltado>>;
  /**
   * Columna a la derecha de la zona de evidencia (la tarjeta de diferencias): los gráficos se reacomodan en lo que
   * queda y la columna entra desde la derecha con el vuelo de siempre. Abrirla o cerrarla es un viaje aunque la
   * composición guardada no cambie.
   */
  lateral?: LateralDeEscena | null;
  /** Presentar en la app: qué hace una ficha (o cerrar) de la tarjeta guardada. Sin esto, la tarjeta solo se ve. */
  accionesDeTarjeta?: AccionesDeTarjeta | null;
  /** Responder en vivo: bloques (por id) cuya respuesta espera sus cifras; muestran la señal de espera. */
  esperan?: ReadonlySet<string>;
  /** Presentar en la app: el gráfico en foco con su marco, o `null`. */
  foco?: FocoDibujado | null;
  /** Presentar en la app: pone un gráfico en foco (botón "Foco" de cada gráfico de `enfocables`). */
  alFoco?: (clave: string) => void;
  enfocables?: ReadonlySet<string>;
  /**
   * La sala se abrió desde un bloque de la página: al montarse, ese bloque sale de su rectángulo en la página y vuela a su
   * lugar en la escena (o al foco, si `foco`). Se lee una vez, al montar.
   */
  desdeFuera?: VueloDesdeFuera | null;
};

/** Lo más que la escena espera, oculta, a que el bloque que llega de la página esté dibujado (y en foco, si se pidió). */
const ESPERA_DEL_VUELO_DE_FUERA_MS = 700;
const escaparClave = (v: string) => v.replace(/["\\]/g, "\\$&");

/** Lo que se ve de una escena: su resolución y sus cifras. */
type Instantanea = {
  resuelta: EscenaResuelta;
  porGrupo: CargasDeGrupos["porGrupo"];
  indice: number;
  lateral: LateralDeEscena | null;
  resaltados: Readonly<Record<string, Resaltado>>;
  foco: FocoDibujado | null;
};
/** Entre la escena y el foco (o entre dos gráficos en foco): a dónde bajan los que van a la repisa y cuáles cambian de forma. */
type SalidaDeFoco = { hacia: ReadonlyMap<string, Caja>; cambiaron: ReadonlySet<string>; aFoco: boolean; desdeFoco: boolean };
/** `pares`: los lugares que salen y llegan con lo mismo dibujado de otro tipo: se transforman (`transformacion.ts`). */
type Salida = { id: number; llegada: Llegada; de: Instantanea; ocultas: ReadonlySet<string>; foco: SalidaDeFoco | null; iguales: readonly PiezaDelMarco[]; cruzadas: readonly PiezaDelMarco[]; pares: readonly ParDeTransformacion[] };
/** La escena del guion que se está mostrando, si va primero su vista general y cuándo se pidió (el disparo). */
type VistaDelPaso = { escena: Escena; general: boolean; disparo: number };
/** El fundido con movimiento reducido: solo opacidad, más corto que el del recorrido. */
const DURACION_DE_FUNDIDO_REDUCIDO_MS = 240;
/** La salida de la capa o de sus textos (`tb-esc-sale`), que no se adelanta. */
/** Las salidas de la capa que sale (la de sus textos y la del titular, que se queda atenuado hasta que entra el nuevo). */
const esLaSalida = (a: Animation): boolean => typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation && (a.animationName === "tb-esc-sale" || a.animationName === "tb-esc-sale-titular");
const blancoDe = (a: Animation): Element | null => (typeof KeyframeEffect !== "undefined" && a.effect instanceof KeyframeEffect ? a.effect.target : null);
const ahora = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());
/** El sistema pide menos movimiento (aunque quien monta el escenario no lo diga). */
const sistemaReducido = (): boolean => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** La escala de la escena de 1280 px al ancho de su marco (`--k`). */
function useEscala(marco: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const fijar = () => {
      const w = el.clientWidth;
      if (w) el.style.setProperty("--k", String(w / ANCHO_DE_ESCENA));
      el.toggleAttribute("data-chico", w > 0 && w / ANCHO_DE_ESCENA < ESCALA_CHICA);
    };
    fijar();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fijar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [marco]);
}

/** ¿Algún bloque de la escena está volando? Solo cuenta el vuelo (animaciones de la caja del bloque), no las de su dibujo. */
const enVuelo = (el: HTMLElement): boolean =>
  [...el.querySelectorAll<HTMLElement>("[data-esc-clave]")].some((b) => typeof b.getAnimations === "function" && b.getAnimations().some((a) => a.playState === "running"));

/** Lugar de un bloque en la rejilla de su página (para saber de qué lado entra), o `null` si no es de una página. */
function lugarEnPagina(fuente: FuenteDeEscenas, escena: Escena, clave: string): Caja | null {
  const pagina = fuente.tablero.paginas.find((p) => p.id === escena.encuadre.pagina);
  const id = clave.slice(clave.indexOf("~") + 1);
  const b = pagina?.bloques.find((x) => x.id === id);
  return b ? { x: b.posicion.col, y: b.posicion.fila, w: b.posicion.ancho, h: b.posicion.alto } : null;
}

/** Lugares en la página de los bloques que mostraba la escena anterior. */
function anterioresEnPagina(fuente: FuenteDeEscenas, r: EscenaResuelta): Caja[] {
  if (r.escena.composicion === "pagina") return [];
  return r.entradas.flatMap((x) => {
    const c = lugarEnPagina(fuente, r.escena, x.clave);
    return c ? [c] : [];
  });
}

const SIN_TARJETA: UsarTarjetaDeEscena = () => null;
const SIN_ELEGIR = (): void => undefined;
const SIN_RESALTADOS: Readonly<Record<string, Resaltado>> = {};

/** Veces que una escena se vuelve a ajustar porque un mapa cambió de forma tras su ajuste. */
const REAJUSTES_POR_FORMA = 3;

/** Una escena tiene todas sus cifras (o su causa), también las de su tarjeta de diferencias: nada sigue esperando. */
export function escenaLista(r: EscenaResuelta, cargas: CargasDeGrupos, ficha: FuenteDeEscenas["ficha"], tarjeta: CargaDeTarjeta | null = null): boolean {
  if (tarjeta?.estado === "cargando") return false;
  if (r.escena.clase) return r.escena.clase !== "cierre" && r.escena.clase !== "metodologia" ? true : ficha.estado !== "cargando";
  if (cargas.calculando) return false;
  const lugares = [...r.entradas, ...r.restoDePagina].map((x) => x.carga).concat(r.cifras.map((c) => c.carga));
  return lugares.every((l) => cargaEn(cargas.porGrupo, l).estado !== "cargando");
}

type PropsDeCapa = {
  fuente: FuenteDeEscenas;
  de: Instantanea;
  movimientoReducido: boolean;
  mini: boolean;
  ocultas?: ReadonlySet<string>;
  raiz?: Ref<HTMLDivElement>;
  estatica?: boolean;
  mapa?: boolean;
  alOpcion?: EscenarioProps["alOpcion"];
  esperan?: ReadonlySet<string>;
  alFoco?: EscenarioProps["alFoco"];
  enfocables?: ReadonlySet<string>;
};

function CapaDeEscena({ fuente, de, movimientoReducido, mini, ocultas, raiz, estatica, mapa, alOpcion, esperan, alFoco, enfocables }: PropsDeCapa) {
  const e = de.resuelta.escena;
  const paso = useMemo(() => pasoDeEscena(e, indiceDeEscenas(fuente.tablero.paginas, [fuente.recorrido])), [e, fuente.tablero, fuente.recorrido]);
  if (e.clase) {
    return (
      <Lamina
        tablero={fuente.tablero}
        recorrido={fuente.recorrido}
        paso={paso}
        indice={de.indice}
        cargas={{ ficha: fuente.ficha }}
        estudio={fuente.estudio}
        modo={mini ? "mini" : "presentar"}
        movimientoReducido={movimientoReducido || mini}
        categorias={fuente.categorias}
        imagenes={fuente.imagenes}
        geo={fuente.geo}
        errorDeGeo={fuente.errorDeGeo}
        listas={fuente.listas}
        enunciados={fuente.enunciados}
        className="tb-esc-lamina"
      />
    );
  }
  return (
    <EscenaDibujada
      ref={raiz}
      fuente={fuente}
      resuelta={de.resuelta}
      porGrupo={de.porGrupo}
      indice={de.indice}
      movimientoReducido={movimientoReducido || mini}
      ocultas={ocultas}
      estatica={estatica}
      mapa={mapa}
      alOpcion={alOpcion}
      esperan={esperan}
      resaltados={de.resaltados}
      lateral={de.lateral}
      foco={de.foco}
      alFoco={alFoco}
      enfocables={enfocables}
    />
  );
}

export function Escenario({ fuente, escenas, indice, movimientoReducido, quieto = false, mini = false, lectura = false, alListo, className, mapa = false, alOpcion, esperan, resaltados, lateral = null, accionesDeTarjeta = null, foco = null, alFoco, enfocables, desdeFuera = null }: EscenarioProps) {
  const delGuion = escenas[Math.max(0, Math.min(escenas.length - 1, indice))];
  const { tablero, recorrido } = fuente;
  // La tarjeta guardada en la escena. Con ella a la vista se retira la capa de presentación, como con la abierta en vivo.
  const useTarjeta = fuente.useTarjeta ?? SIN_TARJETA;
  const tarjeta = useTarjeta(delGuion);
  const conTarjeta = tarjeta !== null && !delGuion.clase;
  const delPaso = useMemo(() => (conTarjeta ? sinCapaDePresentacion(delGuion) : delGuion), [conTarjeta, delGuion]);
  // A otra página: primero la vista general de la página nueva y, al rato, el vuelo a su encuadre (`vistaGeneral.ts`).
  // Se decide al dibujar, con la escena que se mostraba: así el primer cuadro ya es la vista general.
  const [vista, setVista] = useState<VistaDelPaso>(() => ({ escena: delPaso, general: false, disparo: ahora() }));
  if (vista.escena.id !== delPaso.id) {
    const general = !quieto && !mini && foco === null && llegadaEntre(vista.escena, delPaso, movimientoReducido) === "pagina";
    setVista({ escena: delPaso, general, disparo: ahora() });
  }
  const general = vista.general && vista.escena.id === delPaso.id;
  const escena = useMemo(() => (general ? vistaGeneralDe(delPaso) : delPaso), [general, delPaso]);
  useEffect(() => {
    if (!general) return undefined;
    const id = delPaso.id;
    const t = window.setTimeout(() => setVista((v) => (v.general && v.escena.id === id ? { ...v, general: false, disparo: ahora() } : v)), DURACION_DE_LA_VISTA_GENERAL_MS);
    return () => window.clearTimeout(t);
  }, [general, delPaso.id]);
  const disparo = useRef(vista.disparo);
  disparo.current = vista.disparo;
  // Una sola regla para comparar, en vivo, en el guion, en Armar y en el publicado: solo cambia de dónde salen los grupos
  // (la fuente) y la forma y los grupos elegidos (en vivo, del lector; si no, los guardados en cada entrada).
  const { gruposDe, reglaAnterior, panelesPublicados } = fuente;
  const elecciones = fuente.formas?.elecciones;
  const opciones = useMemo(() => opcionesDeLaFuente({ gruposDe, reglaAnterior, panelesPublicados, formas: elecciones ? { elecciones, elegir: SIN_ELEGIR } : undefined }), [gruposDe, reglaAnterior, panelesPublicados, elecciones]);
  const resuelta = useMemo(() => resolverEscena(tablero, recorrido, escena, opciones), [tablero, recorrido, escena, opciones]);
  const crudas = fuente.useCargas(resuelta.grupos);
  // Lo pedido por partes (grupo por grupo, por ítem o por mapa) se junta en el lugar de su entrada.
  const cargas = useMemo((): CargasDeGrupos => ({ ...crudas, porGrupo: conCargasPorPartes(resuelta, crudas.porGrupo) }), [crudas, resuelta]);
  // Sin el rótulo de la opción (el tablero publicado no trae la tarjeta), el de su gráfico.
  const etiqueta = useMemo(() => {
    const d = conTarjeta ? escena.estado.diferencias : null;
    if (!d || !tarjeta) return "";
    if (tarjeta.opcion.etiqueta) return tarjeta.opcion.etiqueta;
    const c = cargaEn(cargas.porGrupo, resuelta.entradas.find((x) => x.clave === claveDeEntrada(d))?.carga ?? null);
    return (c.estado === "listo" ? c.resultado?.celdas.find((x) => x.codigo === d.codigo)?.etiqueta : null) ?? "";
  }, [conTarjeta, escena, tarjeta, cargas.porGrupo, resuelta]);
  const deLaTarjeta = useMemo(
    (): LateralDeEscena | null =>
      conTarjeta && tarjeta
        ? {
            clave: CLAVE_DE_LA_TARJETA,
            ancho: ANCHO_DE_LA_TARJETA,
            nodo: <TarjetaDeDiferencias tarjeta={tarjeta.tarjeta} carga={tarjeta.carga} fichas={tarjeta.fichas} opcion={{ ...tarjeta.opcion, etiqueta }} alto={foco ? ZONA_DE_FOCO.h : ZONA.h} enFoco={foco !== null} alFicha={accionesDeTarjeta?.alFicha} alCerrar={accionesDeTarjeta?.alCerrar} />,
          }
        : null,
    [conTarjeta, tarjeta, etiqueta, accionesDeTarjeta, foco],
  );
  const lateralDeLaEscena = escena.clase || general ? null : (lateral ?? deLaTarjeta);
  // La opción comparada queda marcada en su gráfico; lo marcado en vivo (menú, tarjeta abierta, resaltado) va encima.
  const marcas = useMemo((): Readonly<Record<string, Resaltado>> => {
    const d = conTarjeta ? escena.estado.diferencias : null;
    const propias = d ? { [claveDeEntrada(d)]: { variable: d.variable, codigo: d.codigo } } : SIN_RESALTADOS;
    return mini || !resaltados ? propias : { ...propias, ...resaltados };
  }, [conTarjeta, escena, mini, resaltados]);
  const actual: Instantanea = useMemo(
    () => ({ resuelta, porGrupo: cargas.porGrupo, indice, lateral: lateralDeLaEscena, resaltados: marcas, foco: escena.clase ? null : foco }),
    [resuelta, cargas.porGrupo, indice, lateralDeLaEscena, marcas, foco, escena.clase],
  );

  // "Ver como": lo que cada gráfico comparado dice de sí (su forma, sus grupos) llega aquí y lo leen sus fichas.
  const [ofertas, setOfertas] = useState<Readonly<Record<string, OfertaDeForma>>>({});
  const avisarAFuera = useRef(fuente.formas?.informar);
  avisarAFuera.current = mini ? undefined : fuente.formas?.informar;
  const informar = useCallback((clave: string, oferta: OfertaDeForma | null) => {
    avisarAFuera.current?.(clave, oferta);
    setOfertas((o) => {
      const previa = o[clave];
      if (!oferta) {
        if (!previa) return o;
        const { [clave]: _fuera, ...resto } = o;
        return resto;
      }
      return previa && firmaDeLaOferta(previa) === firmaDeLaOferta(oferta) ? o : { ...o, [clave]: oferta };
    });
  }, []);
  const formasDeLaFuente = mini ? undefined : fuente.formas;
  const claves = foco?.claves.join("\n") ?? null;
  const formas = useMemo(
    (): FormasEnVivo | null =>
      formasDeLaFuente ? { elecciones: formasDeLaFuente.elecciones, elegir: formasDeLaFuente.elegir, ofertas, informar, foco: claves === null ? null : claves.split("\n"), reparto: formasDeLaFuente.reparto ?? null } : null,
    [formasDeLaFuente, ofertas, informar, claves],
  );

  const marco = useRef<HTMLDivElement | null>(null);
  const raiz = useRef<HTMLDivElement | null>(null);
  useEscala(marco);

  // La miniatura no recibe foco ni clics (React 18 no conoce `inert` como prop).
  useLayoutEffect(() => {
    if (mini) marco.current?.setAttribute("inert", "");
    else marco.current?.removeAttribute("inert");
  }, [mini]);

  // La escena que sale se dibuja en una capa encima mientras se desvanece; se retira al terminar.
  const [salida, setSalida] = useState<Salida | null>(null);
  const turno = useRef(0);
  useEffect(() => {
    if (!salida) return undefined;
    const ms = salida.foco ? DURACION_DE_VUELO_MS + 60 : salida.llegada === "fundido" ? DURACION_DE_FUNDIDO_MS : DURACION_DE_SALIDA_MS + 60;
    const t = window.setTimeout(() => setSalida((s) => (s && s.id === salida.id ? null : s)), ms);
    return () => window.clearTimeout(t);
  }, [salida]);

  // Cambio de escena, antes de pintar: cada bloque se ajusta a su caja y viaja desde donde estaba. Lo que sale va a
  // la capa de salida (con sus últimas cifras). Sin cambio, solo se vuelve a ajustar (salvo en pleno vuelo).
  const ultima = useRef<Instantanea | null>(null);
  const cajas = useRef(new Map<string, Caja>());
  const rastro = useRef<Rastro>(SIN_RASTRO);
  const firma = useRef<FirmaDelMarco>(SIN_MARCO);
  /** Las transformaciones entre tipos en curso: un cambio de escena las termina. */
  const transformaciones = useRef<(() => void)[]>([]);
  const [vigia] = useState<VigiaDelDibujo>(vigiaDelDibujo);
  useEffect(() => () => vigia.soltar(), [vigia]);
  useLayoutEffect(() => {
    const previa = ultima.current;
    ultima.current = actual;
    const el = raiz.current;
    const cambio = previa !== null && previa.resuelta.escena.id !== escena.id;
    if (!cambio) {
      // Sin cambio de escena, de sus datos ni de lo dibujado, la pintura no vuelve a ajustar (cambiosDelDibujo.ts).
      const tocada = el !== null && (previa !== actual || vigia.cambio(el));
      if (el && tocada && !enVuelo(el)) {
        cajas.current = volar({ raiz: el, antes: cajas.current, llegada: "corte", porPartes: false, entradaDe: () => [0, 0], antesDeAnimar: () => ajustarEscena(el) });
        // Al montar, el vigía todavía no miraba esta escena: empieza aquí, para que lo que cortó el ajuste no cuente.
        vigia.cambio(el);
        vigia.limpiar();
        rastro.current = leerRastro(el);
      }
      // La firma del marco solo cambia con lo dibujado: medirla en cada pintura forzaba un layout por pintura.
      if (el && (tocada || firma.current === SIN_MARCO)) firma.current = firmaDelMarco(el);
      return;
    }
    let llegada: Llegada = quieto ? "corte" : llegadaEntre(previa.resuelta.escena, escena, movimientoReducido);
    // Sin vista general (en foco o al imprimir), otra página llega con fundido.
    if (llegada === "pagina") llegada = "fundido";
    const desde = disparo.current;
    // Abrir o cerrar la columna lateral reacomoda los gráficos: es un viaje aunque la composición guardada no cambie.
    if (llegada === "estado" && (previa.lateral?.clave ?? null) !== (actual.lateral?.clave ?? null)) llegada = "viaje";
    // Entre la escena y el foco, y entre dos gráficos en foco, siempre se vuela; con movimiento reducido, todo en su sitio.
    const deFoco = (previa.foco !== null || actual.foco !== null) && escenaDelGuion(previa.resuelta.escena.id) === escenaDelGuion(escena.id);
    if (deFoco && llegada !== "corte") llegada = movimientoReducido ? "corte" : previa.foco !== null && actual.foco !== null && previa.foco.claves.join() === actual.foco.claves.join() && previa.foco.relacion === actual.foco.relacion && previa.lateral?.clave === actual.lateral?.clave ? "estado" : "viaje";
    const claveLateral = actual.lateral?.clave ?? null;
    // La letra que llevaba cada gráfico: la del vuelo en curso o, quieto, la de su último ajuste (`letraAnotada.ts`).
    const cortadas = el ? cortarLetras(el) : new Map<string, number>();
    const anotadas = el ? letrasAnotadas(el) : { letras: new Map<string, number>(), rotulos: new Map<string, number>() };
    const anterior: Rastro = { ...rastro.current, letras: new Map([...rastro.current.letras, ...anotadas.letras, ...cortadas]), rotulos: new Map([...rastro.current.rotulos, ...anotadas.rotulos]) };
    let iguales: readonly PiezaDelMarco[] = [];
    let cruzadas: readonly PiezaDelMarco[] = [];
    for (const terminar of transformaciones.current.splice(0)) terminar();
    // La misma pregunta con el mismo filtro dibujada con otro tipo: cada marca se transforma en la suya (no en foco, ni
    // quieto, ni con movimiento reducido, que llega con el fundido).
    const pares = llegada === "viaje" && !deFoco && !quieto && !movimientoReducido && !sistemaReducido() ? paresQueSeTransforman(previa.resuelta.entradas, resuelta.entradas) : [];
    const salir = (deLaSalida: SalidaDeFoco | null) => {
      if (llegada === "corte") return setSalida(null);
      turno.current += 1;
      const siguen = [...resuelta.entradas.map((x) => x.clave), ...(claveLateral && previa.lateral?.clave === claveLateral ? [claveLateral] : [])];
      const fundidos = deLaSalida?.cambiaron ?? new Set<string>();
      return setSalida({ id: turno.current, llegada, de: previa, ocultas: new Set(llegada === "fundido" ? [] : siguen.filter((k) => !fundidos.has(k))), foco: deLaSalida, iguales, cruzadas, pares });
    };
    if (!el) {
      salir(null);
      cajas.current = new Map();
      rastro.current = SIN_RASTRO;
      firma.current = SIN_MARCO;
      return;
    }
    const antes = llegada === "viaje" || llegada === "estado" ? (deFoco ? new Map([...anterior.siluetas, ...cajas.current]) : cajas.current) : new Map<string, Caja>();
    const anteriores = previa.resuelta.escena.encuadre.pagina === escena.encuadre.pagina ? anterioresEnPagina(fuente, previa.resuelta) : [];
    cajas.current = volar({
      raiz: el,
      antes,
      llegada,
      porPartes: escena.movimiento.por_partes !== false,
      entradaDe: (clave) => (clave === claveLateral || (deFoco && actual.foco !== null) ? ENTRADA_DEL_LATERAL : ladoDeEntrada(lugarEnPagina(fuente, escena, clave), anteriores)),
      antesDeAnimar: () => {
        ajustarEscena(el);
        vigia.cambio(el);
        vigia.limpiar();
        rastro.current = leerRastro(el);
      },
      curva: deFoco ? CURVA_DE_FOCO : undefined,
      disparo: desde,
    });
    const cambiaron = deFoco && llegada === "viaje" ? cambiosDeForma(anterior, rastro.current) : new Set<string>();
    if (deFoco && llegada === "viaje") {
      volarLetras(el, anterior, cambiaron);
      volarPiezas(el, anterior);
    } else if (llegada === "viaje") {
      // La letra crece o se achica con la caja: el reacomodo se lee como el mismo gráfico.
      volarLetras(el, { ...anterior, siluetas: new Map() }, cambiaron);
    }
    // Los textos del marco: entra lo que cambió; lo que sigue igual se queda quieto (y la capa que sale no lo repite).
    const firmaNueva = firmaDelMarco(el);
    if (!deFoco && (llegada === "viaje" || llegada === "estado")) {
      iguales = piezasIguales(firma.current, firmaNueva);
      const vuelos = [...cajas.current].flatMap(([k, hasta]) => {
        const desde = antes.get(k);
        return desde && !mismaCaja(desde, hasta) ? [{ desde, hasta }] : [];
      });
      cruzadas = piezasCruzadas(firma.current, vuelos).filter((p) => !iguales.includes(p));
      fundirLoQueCambia(el, piezasQueCambian(firma.current, firmaNueva));
    }
    firma.current = firmaNueva;
    alcanzarLoNuevo(el, desde);
    salir(deFoco && llegada === "viaje" ? { hacia: rastro.current.siluetas, cambiaron, aFoco: actual.foco !== null, desdeFoco: previa.foco !== null } : null);
  });
  const vigente = salida && salida.id === turno.current ? salida : null;
  const llegada: Llegada = vigente?.llegada ?? "corte";

  // La capa que sale hacia el foco (o desde él) anima sus piezas una por una, antes de pintar.
  const capaQueSale = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    // Lo que sale no recibe foco ni clics (React 18 no conoce `inert` como prop).
    const capa = capaQueSale.current;
    capa?.setAttribute("inert", "");
    if (salida?.foco && capa) animarSalida(capa, salida.foco.hacia, salida.foco.cambiaron);
    else if (salida && capa) {
      // El dibujo de la escena que sale ya estaba: sus barras no vuelven a crecer desde cero en la capa recién montada
      // (en el primer cuadro de cada viaje la escena anterior se veía con las barras vacías).
      void capa.offsetWidth;
      if (typeof capa.getAnimations === "function") for (const a of capa.getAnimations({ subtree: true })) if (blancoDe(a) !== capa && !esLaSalida(a) && a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
      if (salida.llegada === "viaje") apartarLoCruzado(capa, salida.cruzadas);
      // Con movimiento reducido la hoja apaga las animaciones del marco: el fundido va aparte, solo de opacidad, para que
      // la escena anterior se desvanezca y no se corte de golpe al retirarse la capa.
      if (salida.llegada === "fundido" && (movimientoReducido || quieto) && typeof capa.animate === "function") capa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURACION_DE_FUNDIDO_REDUCIDO_MS, easing: "linear", fill: "forwards" });
    }
    // Lo que sale también cuenta desde el disparo.
    if (salida && capa) {
      void capa.offsetWidth;
      alcanzarLoNuevo(capa, disparo.current, true);
    }
    // Para cada par que se transforma, la salida y la entrada de siempre se apagan y las marcas pasan de un tipo al otro.
    const el = raiz.current;
    if (salida && capa && el) {
      for (const par of salida.pares) {
        const viejo = capa.querySelector<HTMLElement>(`[data-esc-clave="${par.de.replace(/["\\]/g, "\\$&")}"]`);
        const nuevo = el.querySelector<HTMLElement>(`[data-esc-clave="${par.a.replace(/["\\]/g, "\\$&")}"]`);
        if (viejo && nuevo) transformaciones.current.push(transformarEntreEscenas(viejo, nuevo));
      }
    }
  }, [salida]);
  useEffect(() => () => transformaciones.current.splice(0).forEach((terminar) => terminar()), []);

  // Desde la página: la escena espera oculta a que el bloque esté dibujado (y en foco, si se pidió) y entonces vuela desde
  // su rectángulo de la página. El marco no recorta durante ese vuelo (`foco.css`, `data-vuelo-fuera`).
  const deFuera = useRef<{ v: VueloDesdeFuera; hasta: number } | null>(desdeFuera && !mini && !quieto ? { v: desdeFuera, hasta: ahora() + ESPERA_DEL_VUELO_DE_FUERA_MS } : null);
  const clavesEnFoco = actual.foco?.claves.join("\n") ?? "";
  useLayoutEffect(() => {
    const f = deFuera.current;
    const m = marco.current;
    if (!f || !m) return;
    const soltar = () => {
      deFuera.current = null;
      m.removeAttribute("data-espera-vuelo");
    };
    if (movimientoReducido || sistemaReducido()) return soltar();
    const el = raiz.current;
    const slot = el?.querySelector<HTMLElement>(`.tb-esc-bloque[data-esc-clave$="~${escaparClave(f.v.bloque)}"]:not([data-oculto])`) ?? null;
    const enFoco = !f.v.foco || clavesEnFoco.split("\n").some((k) => k.slice(k.indexOf("~") + 1) === f.v.bloque);
    if (!el || !slot || !enFoco) {
      if (ahora() > f.hasta) soltar();
      else m.setAttribute("data-espera-vuelo", "");
      return;
    }
    soltar();
    const r = f.v.medir();
    if (!r) return;
    // Lo que salía (la escena del guion, antes del foco) no se ve: el bloque llega de la página.
    setSalida(null);
    const sala = m.closest<HTMLElement>(".tb-pres");
    m.setAttribute("data-vuelo-fuera", "");
    sala?.setAttribute("data-vuelo-fuera", "entra");
    const ms = volarDesdeFuera(el, slot, cajaDesdePantalla(el, r), r);
    window.setTimeout(() => {
      m.removeAttribute("data-vuelo-fuera");
      if (sala?.getAttribute("data-vuelo-fuera") === "entra") sala.removeAttribute("data-vuelo-fuera");
    }, ms + 40);
  });
  // Si el bloque no llega a dibujarse, la escena se muestra igual al cumplirse la espera.
  useEffect(() => {
    if (!deFuera.current) return undefined;
    const t = window.setTimeout(() => {
      if (!deFuera.current) return;
      deFuera.current = null;
      marco.current?.removeAttribute("data-espera-vuelo");
    }, ESPERA_DEL_VUELO_DE_FUERA_MS + 50);
    return () => window.clearTimeout(t);
  }, []);

  /**
   * Un ajuste fuera de la pintura (un bloque que cambió de tamaño, cifras que aterrizan) también descarta lo que él
   * mismo cortó y repuso: si no, la pintura siguiente lo leía como dibujo nuevo y volvía a ajustar la escena entera
   * (tres o cuatro ajustes de más por paso de escena).
   */
  const ajustarFuera = useCallback(
    (el: HTMLElement) => {
      ajustarEscena(el);
      vigia.cambio(el);
      vigia.limpiar();
    },
    [vigia],
  );

  // Un bloque que termina de dibujarse después (un mapa) vuelve a ajustarse a su caja, salvo en pleno vuelo.
  useEffect(() => {
    const el = raiz.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    let cuadro = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        if (!enVuelo(el)) ajustarFuera(el);
      });
    });
    el.querySelectorAll(".tb-esc-bloque").forEach((s) => ro.observe(s));
    // Un mapa pasa su lista de debajo al lado cuando conoce su ancho, sin que cambie el tamaño de su lugar: lo ajustado
    // con la forma anterior (filas fuera, "y 9 más") ya no vale. En vuelo se espera al aterrizaje. Con tope, porque la
    // escala que elige el ajuste cambia el ancho que el mapa mide.
    let reajustes = 0;
    let espera = 0;
    const reajustar = () => {
      window.clearTimeout(espera);
      if (enVuelo(el)) espera = window.setTimeout(reajustar, 120);
      else if (reajustes < REAJUSTES_POR_FORMA) {
        reajustes += 1;
        ajustarFuera(el);
      }
    };
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(reajustar);
    mo?.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-lado", "data-compacta"] });
    return () => {
      cancelAnimationFrame(cuadro);
      window.clearTimeout(espera);
      ro.disconnect();
      mo?.disconnect();
    };
  }, [resuelta, cargas.porGrupo]);

  // Cifras que llegan en pleno vuelo no se ajustan entonces (la caja está cambiando de tamaño): se ajustan al aterrizar.
  // Sin esto, un gráfico medido mientras cargaba se quedaba apretado en una esquina de su lugar.
  useEffect(() => {
    let t = 0;
    const alAterrizar = () => {
      const el = raiz.current;
      if (!el) return;
      if (enVuelo(el)) t = window.setTimeout(alAterrizar, 120);
      else ajustarFuera(el);
    };
    if (raiz.current && enVuelo(raiz.current)) t = window.setTimeout(alAterrizar, DURACION_DE_VUELO_MS);
    return () => window.clearTimeout(t);
  }, [resuelta, cargas.porGrupo, lateralDeLaEscena]);

  const lista = escenaLista(resuelta, cargas, fuente.ficha, conTarjeta ? (tarjeta?.carga ?? null) : null);
  useEffect(() => {
    alListo?.(lista && !general);
  }, [alListo, lista, general]);

  return (
    <div
      ref={marco}
      className={`tb-esc-marco${className ? ` ${className}` : ""}`}
      data-escena={delPaso.id}
      data-vista-general={general ? "" : undefined}
      data-llegada={llegada}
      data-movimiento={movimientoReducido || quieto ? "reducido" : undefined}
      data-lectura={lectura && !mini ? "" : undefined}
      aria-hidden={mini ? true : undefined}
      style={{ "--esc-salida": `${llegada === "fundido" ? DURACION_DE_FUNDIDO_MS : DURACION_DE_SALIDA_MS}ms`, "--esc-salida-texto": `${DURACION_DE_SALIDA_DEL_TEXTO_MS}ms` } as CSSProperties}
    >
      <div
        className={`tb-esc-capa${vigente?.foco ? (vigente.foco.aFoco ? " is-a-foco" : " is-desde-foco") : llegada === "viaje" || llegada === "estado" ? " is-llegando" : llegada === "fundido" ? " is-fundiendo" : ""}`}
        data-desde={vigente?.foco?.desdeFoco ? "foco" : undefined}
        data-mismo-titulo={vigente?.foco && vigente.de.foco && actual.foco && vigente.de.foco.titulo === actual.foco.titulo ? "" : undefined}
        key={escena.clase ? `clase-${escena.id}` : "bloques"}
      >
        <ContextoDeFormas.Provider value={formas}>
          <CapaDeEscena
            fuente={fuente}
            de={actual}
            movimientoReducido={movimientoReducido}
            mini={mini}
            raiz={raiz}
            mapa={mapa && !mini}
            alOpcion={mini ? undefined : alOpcion}
            esperan={mini ? undefined : esperan}
            alFoco={mini ? undefined : alFoco}
            enfocables={enfocables}
          />
        </ContextoDeFormas.Provider>
      </div>
      {salida && salida.id === turno.current ? (
        <div ref={capaQueSale} className={`tb-esc-capa is-saliendo${salida.foco ? " es-de-foco" : ""}`} data-llegada={salida.llegada} data-entre-focos={salida.foco?.aFoco && salida.foco.desdeFoco ? "" : undefined} data-iguales={salida.iguales.length ? salida.iguales.join(" ") : undefined} aria-hidden="true" key={`salida-${salida.id}`}>
          <ContextoDeFormas.Provider value={null}>
            <CapaDeEscena fuente={fuente} de={salida.de} movimientoReducido mini ocultas={salida.ocultas} estatica />
          </ContextoDeFormas.Provider>
        </div>
      ) : null}
    </div>
  );
}
