/**
 * Avance › Por segmento: lo que la vista decide sobre las tablas que llegan del
 * motor (`api/monitoreoSegmentos.ts`). Las cifras no se recalculan aquí: solo
 * se agrupan los cortes por público, se ordena la tabla y se elige qué leer
 * primero.
 */

import type { SegmentoColumna, SegmentoCorte, SegmentoFila, SegmentoPublico, SegmentosEstado } from "../../../../../api/monitoreoSegmentos";

/** `motor`: el orden del motor (por tamaño, o por fecha si el corte es temporal). */
export type OrdenDeSegmentos = "motor" | "marco" | "avance" | "nombre";

export type GrupoDeCortes = { actor: string; publico: SegmentoPublico | null; cortes: SegmentoCorte[] };

/** Los cortes agrupados por público, en el orden de los públicos del marco. */
export function cortesPorPublico(estado: Pick<SegmentosEstado, "publicos" | "cortes">): GrupoDeCortes[] {
  const orden = estado.publicos.map((publico) => publico.actor);
  const actores = [...new Set([...orden, ...estado.cortes.map((corte) => corte.actor)])];
  return actores
    .map((actor) => ({
      actor,
      publico: estado.publicos.find((publico) => publico.actor === actor) ?? null,
      cortes: estado.cortes.filter((corte) => corte.actor === actor),
    }))
    .filter((grupo) => grupo.cortes.length > 0);
}

/** La fila agrupada y "Sin dato" se quedan al final sea cual sea el orden. */
function alFinal(fila: SegmentoFila): number {
  if (fila.agrupa > 1) return 2;
  return fila.segmento === "Sin dato" ? 1 : 0;
}

/** Ordena las filas de un corte; `nombre` compara con números (2022 antes que 2023). */
export function ordenarFilas(filas: readonly SegmentoFila[], orden: OrdenDeSegmentos): SegmentoFila[] {
  if (orden === "motor") return [...filas];
  const comparar = (a: SegmentoFila, b: SegmentoFila) => {
    const fin = alFinal(a) - alFinal(b);
    if (fin !== 0) return fin;
    if (orden === "marco") return (b.marco ?? 0) - (a.marco ?? 0) || a.segmento.localeCompare(b.segmento, "es");
    if (orden === "avance") return (a.pctCompletas ?? 0) - (b.pctCompletas ?? 0) || (b.marco ?? 0) - (a.marco ?? 0);
    return a.segmento.localeCompare(b.segmento, "es", { numeric: true });
  };
  return [...filas].sort(comparar);
}

/** El segmento publicado con menor % de completas; la fila agrupada no compite. */
export function segmentoMasBajo(corte: SegmentoCorte): SegmentoFila | null {
  const candidatas = corte.filas.filter((fila) => fila.agrupa <= 1 && fila.pctCompletas != null && fila.segmento !== "Sin dato");
  if (!candidatas.length) return null;
  return candidatas.reduce((menor, fila) => ((fila.pctCompletas ?? 0) < (menor.pctCompletas ?? 0) ? fila : menor));
}

/** Columnas del público que aún no son un corte. */
export function columnasLibres(publico: SegmentoPublico | null | undefined, cortes: readonly SegmentoCorte[]): SegmentoColumna[] {
  if (!publico) return [];
  const usadas = new Set(cortes.filter((corte) => corte.actor === publico.actor).map((corte) => corte.variable));
  return publico.columnas.filter((columna) => !usadas.has(columna.variable));
}

/** El corte que se lee: el del foco o, si no existe, el primero. */
export function corteElegido(cortes: readonly SegmentoCorte[], foco: string | null): SegmentoCorte | null {
  return cortes.find((corte) => corte.id === foco) ?? cortes[0] ?? null;
}
