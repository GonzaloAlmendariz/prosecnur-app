/**
 * Una tabla comparada (o una fila de cifras comparada) con muchos grupos no se sale a lo ancho de su caja (prueba con
 * un estudio real, 2026-11-24: una tabla de 7 grupos cortaba la última columna y dejaba los rótulos en una palabra).
 * Escalera, de lo que menos cambia a lo que más:
 *
 * 1. las columnas ceden su ancho (la hoja: los rótulos se parten en hasta tres líneas antes de recortarse);
 * 2. la letra de las cifras baja por escalones (`data-escalon` 1 y 2 en la hoja);
 * 3. si aun así no cabe, los grupos se parten en dos bloques de columnas, cada uno con la cabecera, el Total y los
 *    rótulos de fila repetidos.
 *
 * Se mide por layout: la caja contra el ancho que pide su contenido. Sin geometría (DOM de pruebas) nada cambia.
 */

import { useLayoutEffect, useState, type RefObject } from "react";

/** Escalones de letra de las cifras: 0 es la de partida. */
export const ESCALONES = 3;

export type AjusteDeTabla = { escalon: number; bloques: number };

/** Los grupos repartidos en `bloques` tramos seguidos, lo más parejos posible (el primero, el más largo). */
export function repartirEnBloques<T>(grupos: readonly T[], bloques: number): T[][] {
  const n = Math.max(1, Math.min(bloques, grupos.length || 1));
  const out: T[][] = [];
  let desde = 0;
  for (let i = 0; i < n; i++) {
    const tam = Math.ceil((grupos.length - desde) / (n - i));
    out.push(grupos.slice(desde, desde + tam));
    desde += tam;
  }
  return out;
}

/**
 * El paso siguiente de la escalera con el número de bloques que hay pintado: el menor escalón con que cabe o, si ninguno
 * cabe con un bloque, dos bloques; con dos, el menor escalón que quepa o el último. `cabe(escalon)` prueba en el DOM.
 * Devuelve el mismo objeto si no hay nada que cambiar.
 */
export function siguienteAjuste(actual: AjusteDeTabla, cabe: (escalon: number) => boolean, grupos: number): { ajuste: AjusteDeTabla; escalonPintado: number } {
  for (let e = 0; e < ESCALONES; e++) {
    if (cabe(e)) return { ajuste: e === actual.escalon ? actual : { ...actual, escalon: e }, escalonPintado: e };
  }
  const ultimo = ESCALONES - 1;
  if (actual.bloques === 1 && grupos > 1) return { ajuste: { escalon: 0, bloques: 2 }, escalonPintado: ultimo };
  return { ajuste: actual.escalon === ultimo ? actual : { ...actual, escalon: ultimo }, escalonPintado: ultimo };
}

/** ¿El contenido de la caja pide más ancho del que tiene? */
const sePasa = (caja: HTMLElement): boolean => caja.scrollWidth > caja.clientWidth + 1;

const DE_PARTIDA: AjusteDeTabla = { escalon: 0, bloques: 1 };

/**
 * Mide la caja y devuelve el ajuste. Prueba cada escalón poniendo `data-escalon` en la caja; los bloques se prueban
 * pintando: con dos bloques, la tabla se vuelve a dibujar partida y se mide otra vez. Con otro contenido (`firma`) u
 * otro ancho de la caja, se parte otra vez de una sola tabla.
 */
export function useTablaQueCabe(caja: RefObject<HTMLElement | null>, firma: string, grupos: number): AjusteDeTabla {
  const [ancho, setAncho] = useState(0);
  const clave = `${firma}|${ancho}`;
  const [estado, setEstado] = useState<{ clave: string; ajuste: AjusteDeTabla }>({ clave, ajuste: DE_PARTIDA });
  const ajuste = estado.clave === clave ? estado.ajuste : DE_PARTIDA;
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setAncho(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [caja]);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el || el.clientWidth <= 0) return;
    const { ajuste: nuevo, escalonPintado } = siguienteAjuste(
      ajuste,
      (e) => {
        el.dataset.escalon = String(e);
        return !sePasa(el);
      },
      grupos,
    );
    el.dataset.escalon = String(nuevo.bloques === ajuste.bloques ? escalonPintado : 0);
    if (nuevo !== ajuste || estado.clave !== clave) setEstado({ clave, ajuste: nuevo });
  });
  return ajuste;
}
