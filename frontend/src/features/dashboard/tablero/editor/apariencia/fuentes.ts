/**
 * Avisos de buenas prácticas sobre la apariencia elegida. Las reglas las define el frente de buenas prácticas
 * (`modelo/buenasPracticasTablero.ts`, `avisosDeApariencia`); aquí solo se les da el nombre de cada opción.
 */

import { avisosDeApariencia as reglas, type AvisoDeApariencia } from "../../modelo/buenasPracticasTablero";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";

export type { AvisoDeApariencia };

/** Rótulo de cada opción por lista (`{lista: {codigo: rótulo}}`), sacado de las variables de la fuente. */
export function rotulosDeListas(fuente: FuenteDelTablero | null): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const v of fuente?.variables ?? []) {
    if (!v.lista) continue;
    const lista = (out[v.lista] ??= {});
    for (const o of v.opciones) lista[o.codigo] ??= o.etiqueta;
  }
  return out;
}

export function avisosDeApariencia(tablero: Tablero, fuente: FuenteDelTablero | null): AvisoDeApariencia[] {
  return reglas(tablero, rotulosDeListas(fuente));
}
