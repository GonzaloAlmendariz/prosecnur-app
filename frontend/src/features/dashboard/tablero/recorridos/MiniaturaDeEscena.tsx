/**
 * Miniatura de una escena en el guion, dibujada con el escenario real, quieto y sin foco (`Escenario` con `mini`).
 *
 * No dispara un pedido al motor por escena en cada tecleo:
 * - se monta cuando entra en la vista del guion (y no se desmonta al salir), y solo después de que el escenario
 *   tiene las cifras de la escena elegida, así su primer pedido ya encuentra en caché lo que comparte con ella;
 * - recibe su escena guardada con retardo (`RETARDO_MS`) y comparada por contenido: mientras se edita no cambia,
 *   y al cambiar pide solo los grupos de cifras que la caché de `useResultados` todavía no tiene.
 * Mientras tanto ocupa la misma caja 16:9 (C2), y hasta que la escena tiene sus cifras la cubre un esqueleto de
 * lámina (un titular y unas barras grises): sin él, la miniatura quedaba en blanco unos segundos y parecía vacía.
 *
 * El esqueleto no es para siempre (`escenas/esperaDeMiniaturas.ts`): si el escenario no tiene sus cifras a tiempo, la
 * miniatura se monta igual; y si montada no llegan las suyas, la cubre un vacío con su causa dentro de la misma caja,
 * hasta que llegan.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";

import { Skeleton } from "../../../../components/Skeleton";
import { Escenario } from "../escenas/Escenario";
import { cubiertaDeMiniatura, ESPERA_POR_MINIATURA_MS, MINIATURA_SIN_CIFRAS, montaLaMiniatura, TOPE_DEL_ESQUELETO_MS } from "../escenas/esperaDeMiniaturas";
import type { FuenteDeEscenas } from "../escenas/fuente";
import type { Escena } from "../modelo/tipos";

export const RETARDO_MS = 600;

/** El valor, con `ms` de retardo: mientras cambia seguido, devuelve el último que se quedó quieto. */
export function useConRetardo<T>(valor: T, ms: number): T {
  const [quieto, setQuieto] = useState(valor);
  useEffect(() => {
    if (quieto === valor) return undefined;
    const t = window.setTimeout(() => setQuieto(valor), ms);
    return () => window.clearTimeout(t);
  }, [valor, ms, quieto]);
  return quieto;
}

/** Se vuelve `true` `ms` después de la primera vez que `activo` lo es, y no vuelve atrás. */
export function useVencido(activo: boolean, ms: number): boolean {
  const [vencido, setVencido] = useState(false);
  useEffect(() => {
    if (!activo || vencido) return undefined;
    const t = window.setTimeout(() => setVencido(true), ms);
    return () => window.clearTimeout(t);
  }, [activo, vencido, ms]);
  return vencido;
}

/** Se vuelve `true` la primera vez que el nodo entra en la vista de su contenedor con desplazamiento. */
function useVisto(ref: RefObject<HTMLElement | null>): boolean {
  const [visto, setVisto] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (visto || !el || typeof IntersectionObserver === "undefined") return undefined;
    const raiz = el.closest<HTMLElement>("[data-guion-scroll]");
    const io = new IntersectionObserver((entradas) => {
      if (entradas.some((x) => x.isIntersecting)) setVisto(true);
    }, { root: raiz, rootMargin: "240px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, visto]);
  return visto;
}

export type MiniaturaDeEscenaProps = {
  fuente: FuenteDeEscenas;
  escena: Escena;
  /** Posición en el recorrido, desde 0 (el número que dibuja la escena). */
  indice: number;
  /** El escenario ya tiene las cifras de la escena elegida: la miniatura puede pedir las suyas. */
  pedir: boolean;
};

export function MiniaturaDeEscena({ fuente, escena, indice, pedir }: MiniaturaDeEscenaProps) {
  const caja = useRef<HTMLSpanElement | null>(null);
  const visto = useVisto(caja);
  const firma = useConRetardo(JSON.stringify(escena), RETARDO_MS);
  // El escenario dibuja `escenas[indice]` con su número: basta la escena en su lugar.
  const lista = useMemo(() => {
    const quieta = JSON.parse(firma) as Escena;
    return Array.from({ length: indice + 1 }, () => quieta);
  }, [firma, indice]);
  const esperaVencida = useVencido(visto, ESPERA_POR_MINIATURA_MS);
  const montada = useRef(false);
  if (montaLaMiniatura({ vista: visto, pedir, esperaVencida })) montada.current = true;
  const topeVencido = useVencido(montada.current, TOPE_DEL_ESQUELETO_MS);
  const [conCifras, setConCifras] = useState(false);
  const alListo = useCallback((listo: boolean) => setConCifras(listo), []);
  const cubierta = cubiertaDeMiniatura({ vista: visto, pedir, esperaVencida, conCifras, topeVencido }, montada.current);
  return (
    <span ref={caja} className="tablero-arm-mini" aria-busy={cubierta === "esqueleto" ? true : undefined}>
      {montada.current ? <Escenario fuente={fuente} escenas={lista} indice={indice} movimientoReducido quieto mini alListo={alListo} /> : null}
      {cubierta === "esqueleto" ? <EsqueletoDeEscena /> : cubierta === "vacio" ? <MiniaturaSinCifras /> : null}
    </span>
  );
}

/** El vacío de una miniatura cuyas cifras no llegaron: una línea en el papel de la lámina, dentro de su caja. */
export function MiniaturaSinCifras() {
  return (
    <span className="tablero-arm-mini-espera tablero-arm-mini-sin-cifras" role="status">
      {MINIATURA_SIN_CIFRAS}
    </span>
  );
}

/** Esqueleto de una lámina mientras llegan sus cifras: el titular y unas barras, con las piezas del kit. */
export function EsqueletoDeEscena() {
  return (
    <span className="tablero-arm-mini-espera" aria-hidden="true">
      <Skeleton forma="titulo" ancho="46%" alto="9%" />
      <span className="tablero-arm-esq-barras">
        <Skeleton forma="texto" ancho="78%" alto="10%" />
        <Skeleton forma="texto" ancho="56%" alto="10%" />
        <Skeleton forma="texto" ancho="64%" alto="10%" />
        <Skeleton forma="texto" ancho="38%" alto="10%" />
      </span>
    </span>
  );
}
