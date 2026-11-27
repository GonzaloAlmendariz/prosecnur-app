/**
 * "Comparar por" del lector en el tablero publicado: lo mismo que la Vista previa (`vista/compararEnLaPagina.ts`,
 * `CeldaQueCompara`, `CompararPor`) con las cifras del paquete en lugar del motor.
 *
 * El armado escribe, por página y pregunta, `datos/_comparar/<pagina>+<variable>.json` con las cifras de cada bloque que
 * se compara por el cruce, sin filtro del lector (api/R/dashboard_tablero_paquete_comparar_pagina.R). Las preguntas que
 * se ofrecen son las que tienen algún archivo en `indice.archivos`: un paquete sin ellos no muestra el control.
 *
 * Solo sin filtro: con un filtro puesto el control queda apagado y dice por qué (`CAUSA_CON_FILTRO_PUBLICADO`).
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useMemo, useState } from "react";
import type { CargaDeBloque, FiltroActivo } from "../features/dashboard/tablero/modelo/contratoVista";
import { normalizarEstadoDelPaquete } from "../features/dashboard/tablero/modelo/normalizar";
import type { IndiceDelPaquete, Pagina, ResultadosPorBloque, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { compararAdmitido, planDeComparar, preguntasDeComparar, type PreguntaDeComparar } from "../features/dashboard/tablero/vista/compararEnLaPagina";
import { CAUSA_CON_FILTRO_PUBLICADO } from "../features/dashboard/tablero/vista/CompararPor";
import { CeldaQueCompara } from "../features/dashboard/tablero/vista/CeldaQueCompara";
import type { ComparacionDeLaPagina } from "../features/dashboard/tablero/vista/PaginaRender";
import { desdeSegmento, segmento, type LectorDeArchivos } from "./origenPaquete";

const RUTA_DE_COMPARAR = /^datos\/_comparar\/([^/+]+)\+([^/+]+)\.json$/;

/** La pregunta de "Comparar por" de la dirección del visor (`comparar=<variable>`), sin validar. */
export function leerCompararDeDireccion(busqueda: string): string | null {
  const v = new URLSearchParams(busqueda).get("comparar");
  return v ? v : null;
}

/** Archivo de una página comparada por una pregunta, igual que `.tablero_paquete_comparar_pagina_ruta` en R. */
export const rutaDeCompararPagina = (pagina: string, variable: string): string => `datos/_comparar/${segmento(pagina)}+${segmento(variable)}.json`;

/** Las preguntas con cifras comparadas en el paquete, con las páginas que las traen. */
export function compararDelIndice(indice: IndiceDelPaquete | null): ReadonlyMap<string, ReadonlySet<string>> {
  const out = new Map<string, Set<string>>();
  for (const a of indice?.archivos ?? []) {
    const m = RUTA_DE_COMPARAR.exec(a.ruta);
    if (!m) continue;
    const variable = desdeSegmento(m[2]);
    const paginas = out.get(variable) ?? new Set<string>();
    paginas.add(desdeSegmento(m[1]));
    out.set(variable, paginas);
  }
  return out;
}

export type EntradaDeCompararDelPaquete = {
  tablero: Tablero;
  indice: IndiceDelPaquete | null;
  pagina: Pagina | undefined;
  leer: LectorDeArchivos;
  filtro: FiltroActivo;
  /** La pregunta de la dirección (`comparar=`), sin validar. */
  comparar: string | null;
  rotulo: (variable: string) => string;
};

export type CompararDelPaquete = {
  preguntas: PreguntaDeComparar[];
  /** La pregunta elegida si se ofrece y no hay filtro. */
  elegida: string | null;
  /** Con un filtro puesto, la causa por la que el control está apagado. */
  apagado: string | null;
  /** Lo que recibe la página; `null` si el paquete no trae comparaciones. */
  pagina: ComparacionDeLaPagina | null;
};

const SIN_CARGAS: Readonly<Record<string, CargaDeBloque>> = {};

export function useCompararDelPaquete({ tablero, indice, pagina, leer, filtro, comparar, rotulo }: EntradaDeCompararDelPaquete): CompararDelPaquete {
  const delIndice = useMemo(() => compararDelIndice(indice), [indice]);
  const preguntas = useMemo(
    () => preguntasDeComparar(tablero, [...delIndice.keys()].map((variable) => ({ variable, rotulo: rotulo(variable), unica: true }))),
    [tablero, delIndice, rotulo],
  );
  const apagado = filtro.length && preguntas.length ? CAUSA_CON_FILTRO_PUBLICADO : null;
  const elegida = apagado ? null : compararAdmitido(comparar, preguntas);
  const plan = useMemo(() => (pagina && elegida ? planDeComparar(tablero, pagina, elegida, []) : null), [tablero, pagina, elegida]);
  const ruta = pagina && elegida && delIndice.get(elegida)?.has(pagina.id) ? rutaDeCompararPagina(pagina.id, elegida) : null;
  const [leidas, setLeidas] = useState<{ ruta: string; cargas: Record<string, CargaDeBloque> } | null>(null);
  useEffect(() => {
    if (!plan) return undefined;
    const control = new AbortController();
    const comparan = Object.entries(plan.bloques).flatMap(([id, d]) => (d.estado === "compara" ? [id] : []));
    const clave = ruta ?? `sin:${plan.variable}`;
    const poner = (resultados: ResultadosPorBloque) => {
      if (control.signal.aborted) return;
      // Un bloque que el paquete no trae se dibuja sin comparar (resultado nulo), nunca queda esperando.
      setLeidas({ ruta: clave, cargas: Object.fromEntries(comparan.map((id) => [id, { estado: "listo", resultado: resultados[id] ?? null }])) });
    };
    if (!ruta) poner({});
    else
      leer(ruta, control.signal)
        .then((x) => poner(normalizarEstadoDelPaquete(x).resultados))
        .catch((e: unknown) => {
          if (control.signal.aborted) return;
          const mensaje = e instanceof Error && e.message ? e.message : "El tablero no trae esta comparación.";
          setLeidas({ ruta: clave, cargas: Object.fromEntries(comparan.map((id) => [id, { estado: "error", mensaje }])) });
        });
    return () => control.abort();
  }, [plan, ruta, leer]);
  const clave = plan ? (ruta ?? `sin:${plan.variable}`) : null;
  const cargas = leidas && leidas.ruta === clave ? leidas.cargas : SIN_CARGAS;
  const deLaPagina = useMemo<ComparacionDeLaPagina | null>(
    () => (preguntas.length ? { plan, cargas, rotulo, Celda: CeldaQueCompara } : null),
    [preguntas.length, plan, cargas, rotulo],
  );
  return { preguntas, elegida, apagado, pagina: deLaPagina };
}
