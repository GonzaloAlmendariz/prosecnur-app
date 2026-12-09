// La distribución de una pregunta numérica con el rango que recibe cada valor: una barra por valor
// observado, del menor al mayor, con su cantidad de casos. Sirve para ver de un vistazo qué valores
// quedan sin rango y dónde cortan los rangos. Si dos rangos cubren un valor gana el de más arriba,
// como en el guardado (`coberturaDeRangos`).

import type { Grupo, RespuestaUnica } from "../../../api/codificacion";
import { valoresDeLaRegla } from "./rangosNumericos";

export type BarraDeValor = {
  valor: number;
  texto: string;
  casos: number;
  /** Posición del rango que lo recibe (0 es el de más arriba), o null si queda sin rango. */
  rango: number | null;
  /** Alto relativo al valor con más casos, entre 0 y 1. */
  alto: number;
};

export type DistribucionDeRangos = {
  barras: BarraDeValor[];
  /** Cuántos valores no numéricos se dejaron fuera del eje (no se dibujan). */
  noNumericos: number;
};

/** Hasta cuántos valores distintos se dibuja una barra por valor; con más, el eje se vuelve ilegible. */
export const TOPE_DE_BARRAS = 120;

export function distribucionDeRangos(
  grupos: readonly Grupo[],
  respuestas: readonly RespuestaUnica[],
): DistribucionDeRangos | null {
  const conjuntos = grupos.map((g) => valoresDeLaRegla(g.regla, respuestas));
  const barras: Omit<BarraDeValor, "alto">[] = [];
  let noNumericos = 0;
  for (const r of respuestas) {
    const n = Number(r.texto_normalizado);
    if (r.texto_normalizado.trim() === "" || !Number.isFinite(n)) {
      noNumericos += 1;
      continue;
    }
    const i = conjuntos.findIndex((c) => c.has(r.texto_normalizado));
    barras.push({ valor: n, texto: r.texto, casos: r.frecuencia, rango: i >= 0 ? i : null });
  }
  if (barras.length < 2 || barras.length > TOPE_DE_BARRAS) return null;
  barras.sort((a, b) => a.valor - b.valor);
  const maximo = Math.max(...barras.map((b) => b.casos));
  return {
    barras: barras.map((b) => ({ ...b, alto: maximo > 0 ? b.casos / maximo : 0 })),
    noNumericos,
  };
}

/** El escalón de la secuencia de datos (1 a 5) de cada rango: los rangos son ordinales, se pintan en secuencia. */
export function escalonDeRango(rango: number, totalDeRangos: number): number {
  if (totalDeRangos <= 1) return 4;
  // Del escalón 1 (claro) al 5 (oscuro), repartidos parejo.
  return 1 + Math.round((rango / (totalDeRangos - 1)) * 4);
}
