import { useCallback, useEffect, useRef, useState } from "react";
import type { Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";

/**
 * El tamaño de contenido de un elemento, al día con `ResizeObserver`; `null` hasta la primera medida (o donde no hay
 * `ResizeObserver`, como en los tests). Devuelve el ref de callback que se pone en el elemento.
 */
export function useTamanoDeElemento<T extends HTMLElement>(): [(nodo: T | null) => void, Tamano | null] {
  const [tamano, setTamano] = useState<Tamano | null>(null);
  const observador = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observador.current?.disconnect(), []);
  const ref = useCallback((nodo: T | null) => {
    observador.current?.disconnect();
    observador.current = null;
    if (!nodo || typeof ResizeObserver === "undefined") return;
    const medir = (w: number, h: number) => setTamano((previo) => (previo && previo.w === w && previo.h === h ? previo : { w, h }));
    medir(nodo.clientWidth, nodo.clientHeight);
    observador.current = new ResizeObserver(([entrada]) => {
      if (entrada) medir(Math.round(entrada.contentRect.width), Math.round(entrada.contentRect.height));
    });
    observador.current.observe(nodo);
  }, []);
  return [ref, tamano];
}
