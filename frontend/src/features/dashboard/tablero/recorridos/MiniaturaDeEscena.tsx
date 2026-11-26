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
 */

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";

import { Skeleton } from "../../../../components/Skeleton";
import { Escenario } from "../escenas/Escenario";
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
  const montada = useRef(false);
  if (visto && pedir) montada.current = true;
  const [conCifras, setConCifras] = useState(false);
  const alListo = useCallback((listo: boolean) => setConCifras(listo), []);
  return (
    <span ref={caja} className="tablero-arm-mini" aria-busy={conCifras ? undefined : true}>
      {montada.current ? <Escenario fuente={fuente} escenas={lista} indice={indice} movimientoReducido quieto mini alListo={alListo} /> : null}
      {conCifras ? null : <EsqueletoDeEscena />}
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
