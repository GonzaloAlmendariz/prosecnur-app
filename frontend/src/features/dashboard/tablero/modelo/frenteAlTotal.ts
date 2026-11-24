/**
 * "Frente al total" al presentar (diseño del gráfico en foco, secciones 1 y 2): la consulta de un gráfico con filtro pide además el total
 * (`comparar_total`) y el gráfico dibuja su raya y la diferencia en puntos que calculó el motor. Solo existe en vivo: se pide
 * sobre una copia del tablero y el documento no cambia.
 *
 * Se apaga, con su causa, sin filtro (la cifra ya es la del total), en un gráfico comparado por grupos y en los tipos que no
 * dibujan la raya. Archivo puro: lo prueba `frenteAlTotal.test.ts`.
 */

import { consultasEnVivo, ubicar, type ContextoEnVivo, type EscenaEnVivo } from "./consultasEnVivo";
import type { Bloque, Recorrido, Tablero, TipoBloque } from "./tipos";

/** Tipos que dibujan la raya del total (`bloques/Barras.tsx`). */
const CON_RAYA: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple", "ranking"]);

export const CAUSA_SIN_FILTRO_TOTAL = "Sin filtro, la cifra ya es la del total.";
export const CAUSA_TOTAL_COMPARADO = "Comparado por grupos no se marca el total.";
export const CAUSA_TOTAL_DONA = "En una dona no se marca el total.";
export const CAUSA_TOTAL_TIPO = "En este gráfico no se marca el total.";

/** Por qué un gráfico no marca el total, o `null`. */
export function causaSinTotal(b: Pick<Bloque, "tipo" | "consulta">, { comparado, conFiltro }: { comparado: boolean; conFiltro: boolean }): string | null {
  if (!conFiltro) return CAUSA_SIN_FILTRO_TOTAL;
  if (comparado) return CAUSA_TOTAL_COMPARADO;
  if (b.tipo === "dona") return CAUSA_TOTAL_DONA;
  return CON_RAYA.has(b.tipo) && !(b.consulta?.comparar_bases?.length ?? 0) ? null : CAUSA_TOTAL_TIPO;
}

/** Un gráfico de la escena y si marca el total. `siempre`: su consulta ya lo pide en el documento. */
export type TotalDeGrafico = { bloque: string; causa: string | null; siempre: boolean };

/** Cada gráfico de la escena viva, en su orden, con la causa por la que no marca el total. */
export function totalesDeLaEscena(ctx: ContextoEnVivo, viva: EscenaEnVivo): TotalDeGrafico[] {
  return consultasEnVivo(ctx, viva).flatMap((c): TotalDeGrafico[] => {
    const u = ubicar(ctx.tablero, viva.recorrido.graficos, c.bloque);
    if (!u) return [];
    const conFiltro = c.corte.length > 0 || c.consulta.filtro !== null;
    return [{ bloque: c.bloque, causa: causaSinTotal(u.bloque, { comparado: c.comparado, conFiltro }), siempre: u.bloque.consulta?.comparar_total === true }];
  });
}

/** ¿Algún gráfico de la escena tiene un filtro? */
export const hayFiltroEnLaEscena = (ctx: ContextoEnVivo, viva: EscenaEnVivo): boolean => consultasEnVivo(ctx, viva).some((c) => c.corte.length > 0 || c.consulta.filtro !== null);

const conTotal = <B extends { id: string; consulta: Bloque["consulta"] }>(b: B, ids: ReadonlySet<string>): B =>
  ids.has(b.id) && b.consulta && !b.consulta.comparar_total ? { ...b, consulta: { ...b.consulta, comparar_total: true } } : b;

/** El tablero y el recorrido con que se piden y dibujan los gráficos de `ids` frente al total. */
export function pedirConTotal(tablero: Tablero, recorrido: Recorrido, ids: ReadonlySet<string>): { tablero: Tablero; recorrido: Recorrido } {
  if (!ids.size) return { tablero, recorrido };
  return {
    tablero: { ...tablero, paginas: tablero.paginas.map((p) => (p.bloques.some((b) => ids.has(b.id)) ? { ...p, bloques: p.bloques.map((b) => conTotal(b, ids)) } : p)) },
    recorrido: { ...recorrido, graficos: recorrido.graficos.map((g) => conTotal(g, ids)) },
  };
}
