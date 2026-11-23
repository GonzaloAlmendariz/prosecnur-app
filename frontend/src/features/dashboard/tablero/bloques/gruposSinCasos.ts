/**
 * Grupos de un cruce sin casos (revisión del 2026-11-23: comparar por una pregunta donde todos contestaron lo mismo
 * dejaba, bajo cada opción, una barra vacía con "Sin casos"). Un grupo cuya base publicada por el motor es cero no se
 * dibuja fila por fila: se nombra una vez ("No: sin casos") y el gráfico usa el espacio para los grupos con casos. Si
 * queda uno solo, el gráfico se ve como el de siempre y la leyenda dice la causa ("Solo hay casos en Sí").
 *
 * No calcula nada: la base de cada grupo es la del `denominador` que publica el motor. Un grupo sin base conocida
 * (`null`) se dibuja como siempre. Archivo puro.
 */

import type { Resultado } from "../modelo/tipos";
import { segmentosDe, type Segmento } from "./indicador";

export type GruposDelCruce = { con: Segmento[]; sin: Segmento[] };

/** Los grupos del cruce con casos y los que tienen base cero. */
export function gruposConCasos(r: Resultado): GruposDelCruce {
  const todos = segmentosDe(r);
  const sin = todos.filter((s) => s.base === 0);
  // Si ningún grupo tiene casos, no hay a quién darle el espacio: se dibujan todos, como siempre.
  if (sin.length === todos.length) return { con: todos, sin: [] };
  return { con: todos.filter((s) => s.base !== 0), sin };
}

/** Lo que se dice de los grupos sin casos: una vez, en la leyenda. `null` si todos tienen casos. */
export function textoDeGruposSinCasos({ con, sin }: GruposDelCruce): string | null {
  if (!sin.length) return null;
  const sinCasos = sin.map((s) => `${s.etiqueta}: sin casos.`).join(" ");
  return con.length === 1 ? `Solo hay casos en ${con[0].etiqueta}. ${sinCasos}` : sinCasos;
}
