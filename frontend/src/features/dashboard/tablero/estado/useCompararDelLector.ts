/**
 * "Comparar por" del lector en la Vista previa de la app (`vista/compararEnLaPagina.ts`): las preguntas que se ofrecen,
 * la elegida si se ofrece, el plan de la página y las cifras de cada bloque partido, pedidas al motor como consulta con
 * cruce (`useResultados`, con la clave de cifras de su consulta partida: no se cruzan con las del bloque sin comparar).
 *
 * Vive en `estado/` y no en `vista/`: habla con la API y no entra al visor.
 */

import { useMemo } from "react";
import { opcionesConCasos } from "../modelo/consultasEnVivo";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { FuenteDelTablero, Pagina, Tablero, Territorio } from "../modelo/tipos";
import { compararAdmitido, paginaComparada, planDeComparar, preguntasDeComparar, type PreguntaDeComparar } from "../vista/compararEnLaPagina";
import type { ComparacionDeLaPagina } from "../vista/PaginaRender";
import { CeldaQueCompara } from "../vista/CeldaQueCompara";
import { useResultados, type BasesDelPedido } from "./useResultados";

export type EntradaDeComparar = {
  activo: boolean;
  tablero: Tablero | null;
  guardado: Tablero | null;
  pagina: Pagina | null;
  fuente: FuenteDelTablero | null;
  filtro: FiltroActivo;
  /** La pregunta de la dirección (`comparar=`), sin validar. */
  comparar: string | null;
  territorio: Territorio | null;
  rotulo: (variable: string) => string;
  bases: BasesDelPedido;
};

export type CompararDelLector = {
  preguntas: PreguntaDeComparar[];
  /** La pregunta elegida, si se ofrece. */
  elegida: string | null;
  /** Lo que recibe la página; `null` fuera de la Vista previa. */
  pagina: ComparacionDeLaPagina | null;
};

const SIN_PREGUNTAS: PreguntaDeComparar[] = [];

export function useCompararDelLector({ activo, tablero, guardado, pagina, fuente, filtro, comparar, territorio, rotulo, bases }: EntradaDeComparar): CompararDelLector {
  const preguntas = useMemo(() => {
    if (!activo || !tablero || !fuente) return SIN_PREGUNTAS;
    const deLaFuente = tablero.cortes.variables.flatMap((v) => {
      const x = fuente.variables.find((y) => y.variable === v);
      return x ? [{ variable: v, rotulo: rotulo(v), unica: true, conCasos: opcionesConCasos(x) }] : [];
    });
    return preguntasDeComparar(tablero, deLaFuente);
  }, [activo, tablero, fuente, rotulo]);
  const elegida = compararAdmitido(comparar, preguntas);
  const plan = useMemo(() => (activo && tablero && pagina && elegida ? planDeComparar(tablero, pagina, elegida, filtro) : null), [activo, tablero, pagina, elegida, filtro]);
  const pedida = useMemo(() => (pagina ? paginaComparada(pagina, plan) : null), [pagina, plan]);
  const { cargas } = useResultados(pedida, guardado, filtro, territorio, undefined, rotulo, undefined, bases);
  const deLaPagina = useMemo<ComparacionDeLaPagina | null>(() => (activo && preguntas.length ? { plan, cargas, rotulo, Celda: CeldaQueCompara } : null), [activo, preguntas.length, plan, cargas, rotulo]);
  return { preguntas, elegida, pagina: deLaPagina };
}
