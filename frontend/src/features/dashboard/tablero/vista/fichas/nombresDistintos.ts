/**
 * Nombres de pregunta sin dos iguales en una misma lista (prueba con un estudio real, R15): "Comparar por" mostraba
 * "Ciclo" dos veces (la pregunta y su recodificada) y "¿En dónde vives actualmente?" tres veces. Cuando dos preguntas
 * se llamarían igual, cada una suma entre paréntesis lo que la distingue para quien lee, en este orden y solo lo que
 * hace falta:
 *
 * 1. su enunciado, si lo que se mostraba era el rótulo corto del tablero;
 * 2. la página del tablero donde se usa;
 * 3. su número de opciones (una recodificada agrupa las de la original);
 * 4. una opción que solo ella tiene;
 * 5. su orden entre las que se llaman igual ("segunda").
 *
 * Nunca el código de la variable. Archivo puro: lo prueba `nombresDistintos.test.ts`.
 */

import type { PreguntaEnVivo } from "../../modelo/consultasEnVivo";

export type PreguntaConNombre = Pick<PreguntaEnVivo, "variable" | "nombre" | "propio" | "enunciado" | "opciones">;

const normal = (t: string) => t.replace(/\s+/g, " ").trim().toLocaleLowerCase("es");

const ORDINALES = ["primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "séptima", "octava", "novena", "décima"];
const ordinal = (i: number) => ORDINALES[i] ?? `número ${i + 1}`;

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

const porOpciones: Criterio = (grupo) => grupo.map((p) => `${p.opciones.length} ${p.opciones.length === 1 ? "opción" : "opciones"}`);

const porOpcionPropia: Criterio = (grupo) =>
  grupo.map((p, i) => {
    const otras = grupo.filter((_, j) => j !== i).map((q) => new Set(q.opciones.map((o) => normal(o.etiqueta))));
    const propia = p.opciones.find((o) => otras.every((s) => !s.has(normal(o.etiqueta))));
    return propia ? `con ${propia.etiqueta.trim()}` : "";
  });

const porOrden: Criterio = (grupo) => grupo.map((_, i) => ordinal(i));

/**
 * Los textos de `preguntas`, en su orden, sin dos iguales. `texto` es lo que cada una mostraría sola; `paginaDe`, el
 * nombre de la página del tablero donde se usa (o `null`).
 */
export function nombresDistintos<P extends PreguntaConNombre>(preguntas: readonly P[], texto: (p: P) => string, paginaDe: (variable: string) => string | null = () => null): string[] {
  const textos = preguntas.map(texto);
  const sufijos: string[][] = preguntas.map(() => []);
  const criterios: Criterio[] = [porEnunciado, porPagina(paginaDe), porOpciones, porOpcionPropia, porOrden];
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
