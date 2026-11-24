/**
 * La cifra que se compara en un gráfico de una sola cifra (cifra, hallazgo, promedio) y sus valores por grupo
 * (diseño de comparar gráficos, sección 2.3, filas "cifra" y "hallazgo"; prototipo `dibujo-cifras.js`, `D.cifras`):
 *
 * - en un promedio, el promedio de cada grupo (consulta P, la misma del gráfico comparado);
 * - si no, la opción o agrupación de la cifra (`aspecto.codigo`); sin código, la que la cifra sin comparar muestra
 *   (la de más casos, que se elige en el Total con la regla de `Cifra.tsx`, nunca por grupo). Si no se puede saber
 *   cuál es, no hay cifra que comparar (`null`) y el gráfico usa su respaldo.
 *
 * Elige celdas que publicó el motor; no calcula ninguna. Archivo puro.
 */

import type { Bloque, Celda, MinimoCasos, Resultado } from "../../modelo/tipos";
import { codigoDelAspecto } from "../BloqueMarco";
import { celdaDeLaCifra } from "../Cifra";
import { celdaDelIndicador, escalaDelIndicador, type EscalaDelIndicador, type QueSeCompara } from "../indicador";
import type { GrupoComparado } from "./comparado";

/** Qué se compara en una cifra; `null` si no se puede saber. */
export function indicadorDeLaCifra(original: Bloque, total: Resultado | null, minimo: Pick<MinimoCasos, "suprimir">): QueSeCompara {
  if (original.consulta?.medida === "promedio") return { tipo: "promedio" };
  const codigo = codigoDelAspecto(original) ?? (total ? (celdaDeLaCifra(original, total, minimo)?.codigo ?? null) : null);
  return codigo !== null ? { tipo: "codigo", codigo } : null;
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
