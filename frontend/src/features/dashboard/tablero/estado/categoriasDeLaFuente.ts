/**
 * Rótulos de las categorías de cada pregunta, para que las notas de los bloques
 * nombren la categoría de un filtro ("Con el filtro fijo del bloque: Sexo, Hombre").
 * Un filtro trae sus categorías con casos; las demás preguntas, sus opciones.
 * Puro: lo prueba `categoriasDeLaFuente.test.ts`.
 */

import { etiquetasDeCategorias, type EtiquetasDeCategorias } from "../modelo/contratoVista";
import type { FuenteDelTablero } from "../modelo/tipos";

export function categoriasDeLaFuente(fuente: FuenteDelTablero | null): EtiquetasDeCategorias | undefined {
  if (!fuente) return undefined;
  return etiquetasDeCategorias(
    fuente.variables.map((v) => ({ variable: v.variable, categorias: v.categorias.length ? v.categorias : v.opciones })),
  );
}
