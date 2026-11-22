/**
 * Cifras de una lámina, pedidas a R con el filtro de su paso (regla P20: lo que el motor
 * publica, sin calcular nada aquí). Cada lugar de la maqueta (`piezasDeLamina`) se
 * resuelve como un bloque de su página con `useResultados`, que usa la caché de R para
 * lo guardado y la caché local por revisión, bloque y corte: dos láminas que muestran el
 * mismo bloque con el mismo filtro no vuelven a pedirlo.
 */

import { useMemo, useRef } from "react";

import type { CargaDeBloque } from "../modelo/contratoVista";
import { piezasDeLamina, type PiezaDeLamina } from "../modelo/maquetas";
import type { Filtro, Pagina, Paso, Tablero } from "../modelo/tipos";
import { useResultados } from "../estado/useResultados";
import { territorioDePagina } from "../modelo/bases";

const SIN_FILTRO: Filtro[] = [];

/**
 * Página de una sola pieza: la de su bloque, con su filtro fijo, y solo ese bloque. Se
 * conserva la misma mientras la pieza no cambie: un documento nuevo (otra edición) con la
 * misma pieza no vuelve a pedir nada.
 */
function usePaginaDe(pieza: PiezaDeLamina | null): { pagina: Pagina | null; filtro: Filtro[] } {
  const clave = pieza ? JSON.stringify([pieza.pagina.id, pieza.pagina.filtro, pieza.original, pieza.filtro]) : "";
  const memo = useRef<{ clave: string; valor: { pagina: Pagina | null; filtro: Filtro[] } } | null>(null);
  if (!memo.current || memo.current.clave !== clave) {
    memo.current = {
      clave,
      valor: pieza ? { pagina: { ...pieza.pagina, bloques: [pieza.original] }, filtro: pieza.filtro } : { pagina: null, filtro: SIN_FILTRO },
    };
  }
  return memo.current.valor;
}

export function useCargasDeLamina(
  tablero: Tablero,
  guardado: Tablero | null,
  paso: Paso,
  ficha: CargaDeBloque,
  rotulo: (variable: string) => string,
): { cargas: Record<string, CargaDeBloque>; calculando: boolean } {
  const piezas = useMemo(() => piezasDeLamina(tablero, paso), [tablero, paso]);
  const a = usePaginaDe(piezas.a);
  const b = usePaginaDe(piezas.b);
  const ra = useResultados(a.pagina, guardado, a.filtro, territorioDePagina(tablero, a.pagina), undefined, rotulo);
  const rb = useResultados(b.pagina, guardado, b.filtro, territorioDePagina(tablero, b.pagina), undefined, rotulo);
  return useMemo(() => {
    const cargas: Record<string, CargaDeBloque> = {};
    if (piezas.a) cargas.a = ra.cargas[piezas.a.original.id] ?? { estado: "cargando" };
    if (piezas.b) cargas.b = rb.cargas[piezas.b.original.id] ?? { estado: "cargando" };
    if (piezas.ficha) cargas.ficha = ficha;
    const esperaFicha = piezas.ficha && ficha.estado === "cargando";
    return { cargas, calculando: ra.calculando || rb.calculando || esperaFicha };
  }, [piezas, ra, rb, ficha]);
}
