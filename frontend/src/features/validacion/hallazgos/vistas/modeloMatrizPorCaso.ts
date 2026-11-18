// La matriz de Hallazgos por caso: qué filas se ven, en qué orden y cómo se
// nombra cada caso. Sin React, para probarlo aparte.

import type { CasoPorFamilias } from "../../../../api/validacionPorCaso";
import { rotuloDeCaso } from "../../rotuloDeCaso";

/** Casos por página, como la tabla de casos de un hallazgo. */
export const CASOS_POR_PAGINA_MATRIZ = 50;

/** El número de encuesta declarado y, si no lo hay, el rótulo del id ("Fila 12"). */
export function nombreDelCaso(caso: Pick<CasoPorFamilias, "id" | "numero">): { texto: string; titulo: string } {
  if (caso.numero) return { texto: caso.numero, titulo: `Encuesta ${caso.numero}` };
  return rotuloDeCaso(caso.id);
}

export function marcasEn(caso: CasoPorFamilias, familia: string): number {
  return caso.celdas[familia]?.length ?? 0;
}

/**
 * Las filas que se ven: con una familia elegida, solo los casos que esa familia
 * marca, ordenados por sus marcas en ella y luego por el total; sin familia,
 * por el total (el orden del motor). La búsqueda compara con el nombre que se
 * ve del caso.
 */
export function filasDeLaMatriz(
  casos: readonly CasoPorFamilias[],
  familia: string | null,
  busqueda: string,
): CasoPorFamilias[] {
  const q = busqueda.trim().toLowerCase();
  let filas = casos.filter((c) => (familia ? marcasEn(c, familia) > 0 : true));
  if (q) {
    filas = filas.filter((c) => nombreDelCaso(c).texto.toLowerCase().includes(q) || c.id.toLowerCase() === q);
  }
  if (familia) {
    // `sort` es estable: a igual cuenta, el orden del motor.
    filas = [...filas].sort((a, b) => marcasEn(b, familia) - marcasEn(a, familia) || b.total - a.total);
  }
  return filas;
}
