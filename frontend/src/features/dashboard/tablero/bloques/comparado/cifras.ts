/**
 * La cifra que se compara en un gráfico de una sola cifra (cifra, hallazgo, promedio) y sus valores por grupo
 * (diseño de comparar gráficos, sección 2.3, filas "cifra" y "hallazgo"; prototipo `dibujo-cifras.js`, `D.cifras`):
 *
 * - en un promedio, el promedio de cada grupo (consulta P, la misma del gráfico comparado);
 * - si no, la opción o agrupación de la cifra (`aspecto.codigo`); sin código, la que la cifra sin comparar muestra:
 *   la más frecuente del total sin el filtro del lector (`opcionDeLaCifra.ts`, M8), la misma para el Total y todos los
 *   grupos, nunca por grupo. Si no se puede saber cuál es, no hay cifra que comparar (`null`) y el gráfico usa su
 *   respaldo.
 *
 * Elige celdas que publicó el motor; no calcula ninguna. Archivo puro.
 */

import type { Bloque, Celda, MinimoCasos, Resultado } from "../../modelo/tipos";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { opcionDeLaCifra } from "../opcionDeLaCifra";
import { celdaDelIndicador, escalaDelIndicador, type EscalaDelIndicador, type QueSeCompara } from "../indicador";
import type { GrupoComparado } from "./comparado";

/** Qué se compara en una cifra; `null` si no se puede saber. */
export function indicadorDeLaCifra(original: Bloque, total: Resultado | null, contexto: Pick<ContextoDeBloque, "listas" | "filtroDePagina" | "territorio"> & { minimo: Pick<MinimoCasos, "suprimir"> }): QueSeCompara {
  if (original.consulta?.medida === "promedio") return { tipo: "promedio" };
  if (!total) return null;
  const o = opcionDeLaCifra(original, total, { ...contexto, minimo: { suprimir: contexto.minimo.suprimir, insuficiente: 0 } });
  return o.tipo === "fija" || o.tipo === "mas_frecuente" ? { tipo: "codigo", codigo: o.codigo } : null;
}

export type CifrasPorGrupo = {
  /** La celda del Total (el gráfico sin comparar); `undefined` sin Total. */
  total: Celda | undefined;
  /** La celda de cada grupo, en el orden de los grupos. */
  grupos: { grupo: GrupoComparado; celda: Celda | undefined }[];
  escala: EscalaDelIndicador;
};

/** Las celdas que se dibujan: la del Total y la de cada grupo, por el indicador. */
export function cifrasPorGrupo(r: Resultado, total: Resultado | null, grupos: readonly GrupoComparado[], que: NonNullable<QueSeCompara>): CifrasPorGrupo {
  return {
    total: total ? celdaDelIndicador(total, que, null) : undefined,
    grupos: grupos.map((grupo) => ({ grupo, celda: celdaDelIndicador(r, que, grupo.codigo) })),
    escala: escalaDelIndicador(total ? [total, r] : [r], que),
  };
}

/**
 * La media numérica o el conteo de cada grupo (consulta F, una por grupo, juntas como cruce en `porPartes.comoCruce`):
 * la única celda de cada resultado. La escala va de 0 al mayor valor del Total y los grupos (diseño, "media numérica
 * desde 0") y, con una media negativa, desde la menor (M10): es geometría de la lista, no una cifra.
 */
export function cifrasDeLaMedia(r: Resultado, total: Resultado | null, grupos: readonly GrupoComparado[]): CifrasPorGrupo {
  const celdaTotal = total?.celdas.find((c) => c.segmento_codigo === null) ?? total?.celdas[0];
  const deGrupos = grupos.map((grupo) => ({ grupo, celda: r.celdas.find((c) => c.segmento_codigo === grupo.codigo) }));
  const valores = [celdaTotal, ...deGrupos.map((x) => x.celda)].flatMap((c) => (c && c.estado === "publicable" && c.valor !== null ? [c.valor] : []));
  const max = valores.length ? Math.max(0, ...valores) : 0;
  const min = valores.length ? Math.min(0, ...valores) : 0;
  return { total: celdaTotal, grupos: deGrupos, escala: { tipo: "promedio", min, max: max > min ? max : min + 1 } };
}
