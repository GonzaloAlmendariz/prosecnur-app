/**
 * Reglas puras de la pestaña Filtros del inspector (auditoría del editor, E13): el filtro fijo del bloque, el de la
 * página y la forma de cada filtro del lector.
 *
 * El tope es el del motor (contrato E3, D9): una cifra admite hasta dos preguntas entre filtros y segmento. El
 * filtro de la página cuenta en todos sus bloques, así que una pregunta no se ofrece si en alguno pasaría del tope.
 *
 * Archivo puro: sin React.
 */

import type { Bloque, FormaDeCorte, Pagina } from "../../../modelo/tipos";
import { ocupadasDelBloque, TOPE_DE_FILTROS_Y_SEGMENTO } from "../modeloInspector";

/** Causa por la que el bloque no lleva filtro fijo, o `null` si lo admite. */
export function causaSinFiltroFijo(b: Pick<Bloque, "tipo" | "consulta">): string | null {
  const c = b.consulta;
  if (!c) return "El bloque no tiene pregunta.";
  if (b.tipo === "fila_cifras") return "No aplica a una fila de cifras.";
  if (c.comparar_bases?.length) return "No aplica a un gráfico que compara entre bases.";
  if (c.salto) return "No aplica a una pregunta filtro con su subpregunta.";
  return null;
}

export const CAUSA_TOPE_EN_LA_PAGINA = "Un bloque de la página ya filtra o compara por dos preguntas.";
export const CAUSA_PREGUNTA_DE_LA_PAGINA = "Es la pregunta de un bloque de la página.";

/**
 * ¿Una pregunta puede ser el filtro fijo de la página? Se mide en cada bloque con datos, sin contar el filtro de
 * página que tiene ahora (es el que se reemplaza).
 */
export function filtroDePaginaPosible(pagina: Pick<Pagina, "bloques">, variable: string): { ok: boolean; causa: string | null } {
  for (const b of pagina.bloques) {
    if (!b.consulta) continue;
    if (b.consulta.variables.length === 1 && b.consulta.variables[0] === variable) return { ok: false, causa: CAUSA_PREGUNTA_DE_LA_PAGINA };
    const ocupadas = ocupadasDelBloque(b, { variable });
    if (ocupadas.size > TOPE_DE_FILTROS_Y_SEGMENTO) return { ok: false, causa: CAUSA_TOPE_EN_LA_PAGINA };
  }
  return { ok: true, causa: null };
}

export const NOMBRE_DE_FORMA: Readonly<Record<FormaDeCorte, string>> = {
  fichas: "Fichas",
  segmentado: "Segmentado",
  desplegable: "Desplegable",
};
