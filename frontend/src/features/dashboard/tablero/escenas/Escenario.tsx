/**
 * El escenario de un recorrido (prototipo aprobado, `escenario.js`, `R.crearEscenario`): dibuja una
 * escena completa y viaja a la siguiente. Lo usan Presentar, la vista del expositor, la Lectura y la
 * copia para imprimir; en el visor publicado, las mismas vistas.
 *
 * - Escena con bloques: `EscenaDibujada` (marco constante, reparto por composición, capa de
 *   presentación y anotaciones).
 * - Escena con clase (portada, separador, cierre, metodología, texto, imagen): la maqueta de lámina
 *   de esa clase (`vista/Lamina`), dentro del mismo marco 16:9.
 * - Viaje (`vuelo.ts`): un bloque que sigue se desplaza y cambia de tamaño en esta capa; lo que
 *   sale (bloques, titular y textos de la escena anterior) se desvanece en una capa encima; lo que
 *   entra llega desde su lado de la página. Fundido para otra página, una escena con clase, una
 *   escena que lo pide y el movimiento reducido. Quieto (miniatura, impresión): sin movimiento.
 *
 * No sabe de dónde vienen las cifras: las pide con `fuente.useCargas` (la app al motor, el visor al
 * paquete). La tarjeta de diferencias que una escena guarda llega por `fuente.useTarjeta` y se dibuja en
 * la misma columna lateral que la abierta en vivo (`lateral`, que manda si la hay): la escena se
 * reacomoda igual en la rejilla, Armar, Leer, la impresión, Presentar y el tablero publicado.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";
import { pasoDeEscena, indiceDeEscenas } from "../modelo/escenas";
import type { CargaDeTarjeta } from "../modelo/tarjetaDeDiferencias";
import type { Escena } from "../modelo/tipos";
import { Lamina } from "../vista/Lamina";
import { claveDeEntrada, resolverEscena, type EscenaResuelta } from "./entradas";
import { ajustarEscena, cargaEn, EscenaDibujada } from "./EscenaDibujada";
import type { Resaltado } from "../modelo/contratoVista";
import { sinCapaDePresentacion } from "../modelo/tarjetaGuardada";
import type { AccionesDeTarjeta, CargasDeGrupos, FuenteDeEscenas, OpcionDeEscena, UsarTarjetaDeEscena } from "./fuente";
import { ANCHO_DE_LA_TARJETA, CLAVE_DE_LA_TARJETA, ENTRADA_DEL_LATERAL, type LateralDeEscena } from "./lateral";
import { ANCHO_DE_ESCENA, ZONA, type Caja } from "./reparto";
import { TarjetaDeDiferencias } from "./TarjetaDeDiferencias";
import { DURACION_DE_FUNDIDO_MS, DURACION_DE_SALIDA_MS, DURACION_DE_VUELO_MS, ladoDeEntrada, llegadaEntre, volar, type Llegada } from "./vuelo";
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
};

/** Lo que se ve de una escena: su resolución y sus cifras. */
type Instantanea = {
  resuelta: EscenaResuelta;
  porGrupo: CargasDeGrupos["porGrupo"];
  indice: number;
  lateral: LateralDeEscena | null;
  resaltados: Readonly<Record<string, Resaltado>>;
};
type Salida = { id: number; llegada: Llegada; de: Instantanea; ocultas: ReadonlySet<string> };

/** La escala de la escena de 1280 px al ancho de su marco (`--k`). */
function useEscala(marco: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const fijar = () => {
      const w = el.clientWidth;
      if (w) el.style.setProperty("--k", String(w / ANCHO_DE_ESCENA));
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
const SIN_RESALTADOS: Readonly<Record<string, Resaltado>> = {};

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
};

function CapaDeEscena({ fuente, de, movimientoReducido, mini, ocultas, raiz, estatica, mapa, alOpcion, esperan }: PropsDeCapa) {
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
    />
  );
}

export function Escenario({ fuente, escenas, indice, movimientoReducido, quieto = false, mini = false, alListo, className, mapa = false, alOpcion, esperan, resaltados, lateral = null, accionesDeTarjeta = null }: EscenarioProps) {
  const delGuion = escenas[Math.max(0, Math.min(escenas.length - 1, indice))];
  const { tablero, recorrido } = fuente;
  // La tarjeta guardada en la escena. Con ella a la vista se retira la capa de presentación, como con la abierta en vivo.
  const useTarjeta = fuente.useTarjeta ?? SIN_TARJETA;
  const tarjeta = useTarjeta(delGuion);
  const conTarjeta = tarjeta !== null && !delGuion.clase;
  const escena = useMemo(() => (conTarjeta ? sinCapaDePresentacion(delGuion) : delGuion), [conTarjeta, delGuion]);
  const resuelta = useMemo(() => resolverEscena(tablero, recorrido, escena), [tablero, recorrido, escena]);
  const cargas = fuente.useCargas(resuelta.grupos);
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
            nodo: <TarjetaDeDiferencias tarjeta={tarjeta.tarjeta} carga={tarjeta.carga} fichas={tarjeta.fichas} opcion={{ ...tarjeta.opcion, etiqueta }} alto={ZONA.h} alFicha={accionesDeTarjeta?.alFicha} alCerrar={accionesDeTarjeta?.alCerrar} />,
          }
        : null,
    [conTarjeta, tarjeta, etiqueta, accionesDeTarjeta],
  );
  const lateralDeLaEscena = escena.clase ? null : (lateral ?? deLaTarjeta);
  // La opción comparada queda marcada en su gráfico; lo marcado en vivo (menú, tarjeta abierta, resaltado) va encima.
  const marcas = useMemo((): Readonly<Record<string, Resaltado>> => {
    const d = conTarjeta ? escena.estado.diferencias : null;
    const propias = d ? { [claveDeEntrada(d)]: { variable: d.variable, codigo: d.codigo } } : SIN_RESALTADOS;
    return mini || !resaltados ? propias : { ...propias, ...resaltados };
  }, [conTarjeta, escena, mini, resaltados]);
  const actual: Instantanea = useMemo(
    () => ({ resuelta, porGrupo: cargas.porGrupo, indice, lateral: lateralDeLaEscena, resaltados: marcas }),
    [resuelta, cargas.porGrupo, indice, lateralDeLaEscena, marcas],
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
    const ms = salida.llegada === "fundido" ? DURACION_DE_FUNDIDO_MS : DURACION_DE_SALIDA_MS + 60;
    const t = window.setTimeout(() => setSalida((s) => (s && s.id === salida.id ? null : s)), ms);
    return () => window.clearTimeout(t);
  }, [salida]);

  // Cambio de escena, antes de pintar: cada bloque se ajusta a su caja y viaja desde donde estaba. Lo que sale va a
  // la capa de salida (con sus últimas cifras). Sin cambio, solo se vuelve a ajustar (salvo en pleno vuelo).
  const ultima = useRef<Instantanea | null>(null);
  const cajas = useRef(new Map<string, Caja>());
  useLayoutEffect(() => {
    const previa = ultima.current;
    ultima.current = actual;
    const el = raiz.current;
    const cambio = previa !== null && previa.resuelta.escena.id !== escena.id;
    if (!cambio) {
      if (el && !enVuelo(el)) cajas.current = volar({ raiz: el, antes: cajas.current, llegada: "corte", porPartes: false, entradaDe: () => [0, 0], antesDeAnimar: () => ajustarEscena(el) });
      return;
    }
    let llegada: Llegada = quieto ? "corte" : llegadaEntre(previa.resuelta.escena, escena, movimientoReducido);
    // Abrir o cerrar la columna lateral reacomoda los gráficos: es un viaje aunque la composición guardada no cambie.
    if (llegada === "estado" && (previa.lateral?.clave ?? null) !== (actual.lateral?.clave ?? null)) llegada = "viaje";
    const claveLateral = actual.lateral?.clave ?? null;
    if (llegada !== "corte") {
      turno.current += 1;
      const siguen = [...resuelta.entradas.map((x) => x.clave), ...(claveLateral && previa.lateral?.clave === claveLateral ? [claveLateral] : [])];
      setSalida({ id: turno.current, llegada, de: previa, ocultas: new Set(llegada === "fundido" ? [] : siguen) });
    } else setSalida(null);
    if (!el) {
      cajas.current = new Map();
      return;
    }
    const antes = llegada === "viaje" || llegada === "estado" ? cajas.current : new Map<string, Caja>();
    const anteriores = previa.resuelta.escena.encuadre.pagina === escena.encuadre.pagina ? anterioresEnPagina(fuente, previa.resuelta) : [];
    cajas.current = volar({
      raiz: el,
      antes,
      llegada,
      porPartes: escena.movimiento.por_partes !== false,
      entradaDe: (clave) => (clave === claveLateral ? ENTRADA_DEL_LATERAL : ladoDeEntrada(lugarEnPagina(fuente, escena, clave), anteriores)),
      antesDeAnimar: () => ajustarEscena(el),
    });
  });
  const llegada: Llegada = salida && salida.id === turno.current ? salida.llegada : "corte";

  // Un bloque que termina de dibujarse después (un mapa) vuelve a ajustarse a su caja, salvo en pleno vuelo.
  useEffect(() => {
    const el = raiz.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    let cuadro = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        if (!enVuelo(el)) ajustarEscena(el);
      });
    });
    el.querySelectorAll(".tb-esc-bloque").forEach((s) => ro.observe(s));
    return () => {
      cancelAnimationFrame(cuadro);
      ro.disconnect();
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
      else ajustarEscena(el);
    };
    if (raiz.current && enVuelo(raiz.current)) t = window.setTimeout(alAterrizar, DURACION_DE_VUELO_MS);
    return () => window.clearTimeout(t);
  }, [resuelta, cargas.porGrupo, lateralDeLaEscena]);

  const lista = escenaLista(resuelta, cargas, fuente.ficha, conTarjeta ? (tarjeta?.carga ?? null) : null);
  useEffect(() => {
    alListo?.(lista);
  }, [alListo, lista]);

  return (
    <div
      ref={marco}
      className={`tb-esc-marco${className ? ` ${className}` : ""}`}
      data-escena={escena.id}
      data-llegada={llegada}
      data-movimiento={movimientoReducido || quieto ? "reducido" : undefined}
      aria-hidden={mini ? true : undefined}
      style={{ "--esc-salida": `${llegada === "fundido" ? DURACION_DE_FUNDIDO_MS : DURACION_DE_SALIDA_MS}ms` } as CSSProperties}
    >
      <div className={`tb-esc-capa${llegada === "viaje" || llegada === "estado" ? " is-llegando" : llegada === "fundido" ? " is-fundiendo" : ""}`} key={escena.clase ? `clase-${escena.id}` : "bloques"}>
        <CapaDeEscena fuente={fuente} de={actual} movimientoReducido={movimientoReducido} mini={mini} raiz={raiz} mapa={mapa && !mini} alOpcion={mini ? undefined : alOpcion} esperan={mini ? undefined : esperan} />
      </div>
      {salida && salida.id === turno.current ? (
        <div className="tb-esc-capa is-saliendo" data-llegada={salida.llegada} aria-hidden="true" key={`salida-${salida.id}`}>
          <CapaDeEscena fuente={fuente} de={salida.de} movimientoReducido mini ocultas={salida.ocultas} estatica />
        </div>
      ) : null}
    </div>
  );
}
