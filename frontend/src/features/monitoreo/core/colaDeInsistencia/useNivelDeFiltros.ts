import { useLayoutEffect, useRef } from "react";

/**
 * Cuántos filtros caben en una fila. Los selectores miden lo que mide su valor
 * ("Diego Paredes (insiste poco)"), así que el ancho de la barra no basta para
 * saberlo: se mide el contenido y se pasa al menú lo que no entra.
 *
 * - 0: todos en la barra.
 * - 1: la cuota pasa a "Más filtros".
 * - 2: también los intentos y el interruptor.
 */
export type NivelDeFiltros = 0 | 1 | 2;

/** El primer nivel que cabe; si ninguno cabe, el último, donde los selectores ceden ancho. */
export function primerNivelQueCabe(niveles: readonly NivelDeFiltros[], cabe: (nivel: NivelDeFiltros) => boolean): NivelDeFiltros {
  return niveles.find((nivel) => cabe(nivel)) ?? niveles[niveles.length - 1] ?? 0;
}

function cabeEnUnaFila(barra: HTMLElement): boolean {
  const relleno = Number.parseFloat(getComputedStyle(barra).paddingRight) || 0;
  const borde = barra.getBoundingClientRect().right - relleno;
  return Array.from(barra.children).every((hijo) => {
    const caja = hijo.getBoundingClientRect();
    return caja.width === 0 || caja.right <= borde + 1;
  });
}

/** Escribe `data-nivel` en la barra antes de pintar: sin estado de React no hay un cuadro con la barra desbordada. */
export function useNivelDeFiltros<T extends HTMLElement>(conCuota: boolean) {
  const ref = useRef<T | null>(null);
  const medir = useRef(() => {});
  medir.current = () => {
    const barra = ref.current;
    if (!barra) return;
    const nivel = primerNivelQueCabe(conCuota ? [0, 1, 2] : [0, 2], (candidato) => {
      barra.dataset.nivel = String(candidato);
      return cabeEnUnaFila(barra);
    });
    barra.dataset.nivel = String(nivel);
  };
  // Sin dependencias: cualquier cambio de valor cambia el ancho de su selector.
  useLayoutEffect(() => medir.current());
  useLayoutEffect(() => {
    const barra = ref.current;
    if (!barra || typeof ResizeObserver === "undefined") return undefined;
    const observador = new ResizeObserver(() => medir.current());
    observador.observe(barra);
    // La fuente llega después del primer cuadro y cambia los anchos.
    void document.fonts?.ready.then(() => medir.current());
    return () => observador.disconnect();
  }, []);
  return ref;
}
