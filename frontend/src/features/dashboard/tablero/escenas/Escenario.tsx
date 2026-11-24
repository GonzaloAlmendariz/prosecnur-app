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
 * paquete).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";
import { pasoDeEscena, indiceDeEscenas } from "../modelo/escenas";
import type { Escena } from "../modelo/tipos";
import { Lamina } from "../vista/Lamina";
import { resolverEscena, type EscenaResuelta } from "./entradas";
import { ajustarEscena, cargaEn, EscenaDibujada } from "./EscenaDibujada";
import type { Resaltado } from "../modelo/contratoVista";
import type { CargasDeGrupos, FuenteDeEscenas, OpcionDeEscena } from "./fuente";
import { ENTRADA_DEL_LATERAL, type LateralDeEscena } from "./lateral";
import { ANCHO_DE_ESCENA, type Caja } from "./reparto";
import { DURACION_DE_FUNDIDO_MS, DURACION_DE_SALIDA_MS, ladoDeEntrada, llegadaEntre, volar, type Llegada } from "./vuelo";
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
  /** Responder en vivo: bloques (por id) cuya respuesta espera sus cifras; muestran la señal de espera. */
  esperan?: ReadonlySet<string>;
};

/** Lo que se ve de una escena: su resolución y sus cifras. */
type Instantanea = { resuelta: EscenaResuelta; porGrupo: CargasDeGrupos["porGrupo"]; indice: number; lateral: LateralDeEscena | null };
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

/** Una escena tiene todas sus cifras (o su causa): ningún bloque sigue esperando. */
export function escenaLista(r: EscenaResuelta, cargas: CargasDeGrupos, ficha: FuenteDeEscenas["ficha"]): boolean {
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
  resaltados?: EscenarioProps["resaltados"];
};

function CapaDeEscena({ fuente, de, movimientoReducido, mini, ocultas, raiz, estatica, mapa, alOpcion, esperan, resaltados }: PropsDeCapa) {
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
      resaltados={resaltados}
      lateral={de.lateral}
    />
  );
}

export function Escenario({ fuente, escenas, indice, movimientoReducido, quieto = false, mini = false, alListo, className, mapa = false, alOpcion, esperan, resaltados, lateral = null }: EscenarioProps) {
  const escena = escenas[Math.max(0, Math.min(escenas.length - 1, indice))];
  const { tablero, recorrido } = fuente;
  const resuelta = useMemo(() => resolverEscena(tablero, recorrido, escena), [tablero, recorrido, escena]);
  const cargas = fuente.useCargas(resuelta.grupos);
  const lateralDeLaEscena = escena.clase ? null : lateral;
  const actual: Instantanea = useMemo(() => ({ resuelta, porGrupo: cargas.porGrupo, indice, lateral: lateralDeLaEscena }), [resuelta, cargas.porGrupo, indice, lateralDeLaEscena]);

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

  const lista = escenaLista(resuelta, cargas, fuente.ficha);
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
        <CapaDeEscena fuente={fuente} de={actual} movimientoReducido={movimientoReducido} mini={mini} raiz={raiz} mapa={mapa && !mini} alOpcion={mini ? undefined : alOpcion} esperan={mini ? undefined : esperan} resaltados={mini ? undefined : resaltados} />
      </div>
      {salida && salida.id === turno.current ? (
        <div className="tb-esc-capa is-saliendo" data-llegada={salida.llegada} aria-hidden="true" key={`salida-${salida.id}`}>
          <CapaDeEscena fuente={fuente} de={salida.de} movimientoReducido mini ocultas={salida.ocultas} estatica />
        </div>
      ) : null}
    </div>
  );
}
