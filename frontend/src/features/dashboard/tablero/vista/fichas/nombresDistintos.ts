/**
 * Nombres de pregunta sin dos iguales en una misma lista (prueba con un estudio real, R15 y D2): "Comparar por" mostraba
 * "Ciclo" dos veces (la pregunta y su recodificada) y "¿En dónde vives actualmente?" tres veces, y se eligió la cruda
 * creyendo que era la recodificada. Cuando dos preguntas se llamarían igual, cada una suma entre paréntesis lo que la
 * distingue para quien lee, en este orden y solo lo que hace falta:
 *
 * 1. su enunciado, si lo que se mostraba era el rótulo corto del tablero;
 * 2. "recodificada", si su nombre en el instrumento termina en `_recod` y la otra no;
 * 3. la página del tablero donde se usa;
 * 4. su nombre en el instrumento (A6, A7), cuando nada de lo anterior dice cuál es cuál (decisión del 2026-11-26: el
 *    número de opciones o el orden no le decían a quien elige cuál era la que buscaba).
 *
 * `recodificadasPrimero` pone la recodificada delante de las que se llaman igual. Archivo puro: lo prueba
 * `nombresDistintos.test.ts`.
 */

import type { PreguntaEnVivo } from "../../modelo/consultasEnVivo";

export type PreguntaConNombre = Pick<PreguntaEnVivo, "variable" | "nombre" | "propio" | "enunciado" | "opciones">;

const normal = (t: string) => t.replace(/\s+/g, " ").trim().toLocaleLowerCase("es");

/** Un criterio da, para cada pregunta del grupo, lo que se suma entre paréntesis ("" = nada). */
type Criterio = (grupo: readonly PreguntaConNombre[], textos: readonly string[]) => string[];

const porEnunciado: Criterio = (grupo, textos) =>
  grupo.map((p, i) => (p.propio && p.enunciado.trim() && normal(p.enunciado) !== normal(textos[i]) ? p.enunciado.trim() : ""));

const porPagina =
  (paginaDe: (variable: string) => string | null): Criterio =>
  (grupo) =>
    grupo.map((p) => {
      const pagina = paginaDe(p.variable);
      return pagina ? `página ${pagina}` : "";
    });

/** Nombre en el instrumento de una recodificada: termina en `_recod` (la convención de Codificación). */
export const esRecodificada = (variable: string): boolean => /_recod$/i.test(variable);

const porRecodificada: Criterio = (grupo) => grupo.map((p) => (esRecodificada(p.variable) ? "recodificada" : ""));

const porNombreCorto: Criterio = (grupo) => grupo.map((p) => p.variable);

/**
 * Los textos de `preguntas`, en su orden, sin dos iguales. `texto` es lo que cada una mostraría sola; `paginaDe`, el
 * nombre de la página del tablero donde se usa (o `null`).
 */
export function nombresDistintos<P extends PreguntaConNombre>(preguntas: readonly P[], texto: (p: P) => string, paginaDe: (variable: string) => string | null = () => null): string[] {
  const textos = preguntas.map(texto);
  const sufijos: string[][] = preguntas.map(() => []);
  const criterios: Criterio[] = [porEnunciado, porRecodificada, porPagina(paginaDe), porNombreCorto];
  const firma = (i: number) => `${normal(textos[i])}|${sufijos[i].map(normal).join("|")}`;

  const distinguir = (indices: number[], desde: number) => {
    if (indices.length < 2) return;
    for (let c = desde; c < criterios.length; c++) {
      const valores = criterios[c](
        indices.map((i) => preguntas[i]),
        indices.map((i) => textos[i]),
      );
      if (new Set(valores.map(normal)).size < 2) continue;
      indices.forEach((i, k) => {
        if (valores[k]) sufijos[i].push(valores[k]);
      });
      for (const sub of agrupar(indices, firma)) distinguir(sub, c + 1);
      return;
    }
  };
  for (const grupo of agrupar(preguntas.map((_, i) => i), firma)) distinguir(grupo, 0);
  return textos.map((t, i) => (sufijos[i].length ? `${t} (${sufijos[i].join(", ")})` : t));
}

/** Los índices que comparten firma, en grupos de dos o más. */
function agrupar(indices: readonly number[], firma: (i: number) => string): number[][] {
  const grupos = new Map<string, number[]>();
  for (const i of indices) {
    const k = firma(i);
    grupos.set(k, [...(grupos.get(k) ?? []), i]);
  }
  return [...grupos.values()].filter((g) => g.length > 1);
}

/**
 * Las preguntas con cada recodificada delante de las que se llaman igual que ella (`texto`), en el lugar de la primera
 * de ellas; las demás quedan en su orden.
 */
export function recodificadasPrimero<P extends Pick<PreguntaConNombre, "variable">>(preguntas: readonly P[], texto: (p: P) => string): P[] {
  const primero = new Map<string, number>();
  preguntas.forEach((p, i) => {
    const k = normal(texto(p));
    if (!primero.has(k)) primero.set(k, i);
  });
  return preguntas
    .map((p, i) => ({ p, i, k: normal(texto(p)) }))
    .sort((a, b) => {
      const ga = primero.get(a.k) ?? a.i;
      const gb = primero.get(b.k) ?? b.i;
      if (ga !== gb) return ga - gb;
      return Number(esRecodificada(b.p.variable)) - Number(esRecodificada(a.p.variable)) || a.i - b.i;
    })
    .map((x) => x.p);
}
