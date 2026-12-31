// La matriz de Hallazgos por caso: qué filas se ven, en qué orden y cómo se
// nombra cada caso. Sin React, para probarlo aparte.

import { paraBuscar } from "../../../../lib/busqueda";
import type { CasoPorFamilias, HallazgosPorCaso } from "../../../../api/validacionPorCaso";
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
  const q = paraBuscar(busqueda);
  let filas = casos.filter((c) => (familia ? marcasEn(c, familia) > 0 : true));
  if (q) {
    filas = filas.filter((c) => paraBuscar(nombreDelCaso(c).texto).includes(q) || paraBuscar(c.id) === q);
  }
  if (familia) {
    // `sort` es estable: a igual cuenta, el orden del motor.
    filas = [...filas].sort((a, b) => marcasEn(b, familia) - marcasEn(a, familia) || b.total - a.total);
  }
  return filas;
}

/**
 * Una columna de la matriz. Sin familia elegida, cada columna es una familia y
 * su celda cuenta las reglas de la familia que marcan al caso. Con una familia
 * elegida, cada columna es una regla de esa familia, en el orden de la
 * auditoría, y su celda dice si la regla marca al caso.
 */
export type ColumnaDeLaMatriz =
  | { tipo: "familia"; clave: string; familia: string; nombre: string; nCasos: number; nReglas: number }
  | { tipo: "regla"; clave: string; familia: string; nombre: string; nCasos: number };

export function columnasDeLaMatriz(datos: HallazgosPorCaso, familia: string | null): ColumnaDeLaMatriz[] {
  if (!familia) {
    return datos.familias.map((f) => ({ tipo: "familia", clave: f.familia, familia: f.familia, nombre: f.nombre, nCasos: f.nCasos, nReglas: f.nReglas }));
  }
  return Object.values(datos.reglas)
    .filter((r) => r.familia === familia && r.nCasos > 0)
    .map((r) => ({ tipo: "regla", clave: r.id, familia, nombre: r.nombre, nCasos: r.nCasos }));
}

/** Lo que la celda cuenta: reglas de la familia, o 1 si la regla marca al caso y 0 si no. */
export function valorDeLaCelda(caso: CasoPorFamilias, columna: ColumnaDeLaMatriz): number {
  if (columna.tipo === "familia") return marcasEn(caso, columna.familia);
  return caso.celdas[columna.familia]?.includes(columna.clave) ? 1 : 0;
}
