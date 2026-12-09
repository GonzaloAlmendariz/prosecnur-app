/**
 * Datos > Cifras y bases, tarjetas de base pequeña (auditoría estética D1, 2026-12-09). Una categoría que se repite en
 * muchas preguntas (el "SIN INF" de cada ítem de una batería) no lleva una tarjeta por pregunta: va en una sola tarjeta
 * con su nombre, una fila por pregunta. Así 21 tarjetas iguales pasan a ser una, y las preguntas con categorías
 * propias (Sexo, Región) quedan a la vista. Puro: lo prueba `basePequena.test.ts`.
 */

import type { FiltroConBasePequena } from "./modeloDatos";

/** Desde cuántas preguntas una misma categoría se junta en su propia tarjeta. */
export const REPETIDA_DESDE = 3;

export type FilaDeBasePequena = { clave: string; nombre: string; n: number };

export type TarjetaDeBasePequena =
  | { tipo: "pregunta"; clave: string; titulo: string; enLaBarra: boolean; filas: FilaDeBasePequena[] }
  | { tipo: "categoria"; clave: string; titulo: string; filas: (FilaDeBasePequena & { enLaBarra: boolean })[] };

/** Las tarjetas: primero las de cada pregunta (las de la barra antes, como llegan), después las categorías repetidas. */
export function tarjetasDeBasePequena(filtros: readonly FiltroConBasePequena[], desde = REPETIDA_DESDE): TarjetaDeBasePequena[] {
  const cuantas = new Map<string, number>();
  for (const f of filtros) for (const e of new Set(f.categorias.map((c) => c.etiqueta))) cuantas.set(e, (cuantas.get(e) ?? 0) + 1);
  const repetida = (etiqueta: string) => (cuantas.get(etiqueta) ?? 0) >= desde;
  const porPregunta: TarjetaDeBasePequena[] = filtros
    .map((f) => ({
      tipo: "pregunta" as const,
      clave: f.variable,
      titulo: f.pregunta,
      enLaBarra: f.enLaBarra,
      filas: f.categorias.filter((c) => !repetida(c.etiqueta)).map((c) => ({ clave: c.codigo, nombre: c.etiqueta, n: c.n })),
    }))
    .filter((t) => t.filas.length > 0);
  const etiquetas = [...cuantas.keys()].filter(repetida);
  const porCategoria: TarjetaDeBasePequena[] = etiquetas.map((e) => ({
    tipo: "categoria",
    clave: `categoria:${e}`,
    titulo: e,
    filas: filtros.flatMap((f) => f.categorias.filter((c) => c.etiqueta === e).map((c) => ({ clave: `${f.variable}:${c.codigo}`, nombre: f.pregunta, n: c.n, enLaBarra: f.enLaBarra }))),
  }));
  return [...porPregunta, ...porCategoria];
}
