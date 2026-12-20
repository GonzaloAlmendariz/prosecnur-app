/**
 * Reglas puras de las bases en el editor (contrato E3, sección 15): las opciones de un desplegable de bases,
 * cuándo un bloque puede comparar la misma pregunta entre bases y cómo queda su consulta al hacerlo o al dejar
 * de hacerlo.
 *
 * Archivo puro: sin React.
 */

import type { BaseListada } from "../../estado/useBases";
import { formatoCasos } from "../../modelo/formato";
import { MAX_BASES_COMPARADAS, MEDIDAS_QUE_COMPARAN_BASES } from "../../modelo/normalizar";
import type { BaseComparada, Bloque, Consulta, EquivalenciasDePregunta, FuenteDelTablero, TipoBloque, Pagina } from "../../modelo/tipos";
import type { OpcionDePregunta } from "../controles/modeloSelector";

/** Tipos de bloque que saben dibujar una serie por base. */
export const TIPOS_QUE_COMPARAN_BASES: readonly TipoBloque[] = ["barras", "multiple", "ranking", "escala", "dona", "tabla"];

/** Casos de una base si la fuente ya los trae: "412 casos". `null` si todavía no se leyó. */
export function casosDeLaBase(fuente: FuenteDelTablero | null, base: string): string | null {
  const propia = fuente?.por_base[base];
  if (propia) return propia.preparada ? formatoCasos(propia.casos.cuentan) : "Sin preparar en Analítica";
  return fuente && (fuente.base_predeterminada ?? fuente.base) === base ? formatoCasos(fuente.casos.cuentan) : null;
}

/** Opciones del desplegable de bases: cada base con su rótulo y sus casos; una que el estudio ya no tiene, apagada. */
export function opcionesDeBases(lista: readonly BaseListada[], fuente: FuenteDelTablero | null): OpcionDePregunta[] {
  return lista.map((b) => ({
    valor: b.base_datos,
    rotulo: b.rotulo,
    detalle: casosDeLaBase(fuente, b.base_datos),
    causa: b.faltante ? "Ya no está en el estudio" : null,
  }));
}

/** Causa por la que el bloque no puede comparar entre bases, o `null` si puede. */
export function causaSinCompararBases(bloque: Bloque): string | null {
  const c = bloque.consulta;
  if (!c) return "El bloque no tiene pregunta.";
  if (c.comparar_bases?.length) return null;
  if (!TIPOS_QUE_COMPARAN_BASES.includes(bloque.tipo)) return "Este tipo de gráfico muestra una sola base.";
  if (!(MEDIDAS_QUE_COMPARAN_BASES as readonly string[]).includes(c.medida)) return "Este tipo de gráfico muestra una sola base.";
  if (c.variables.length !== 1) return c.variables.length ? "Se compara una sola pregunta entre bases." : "Primero se elige la pregunta.";
  if (c.cruce) return "Quita Comparar por: la base ya es la comparación.";
  if (c.filtro) return "Quita el filtro del bloque para comparar entre bases.";
  return null;
}

/** Una base que se puede sumar a la comparación, con la pregunta que el motor sugiere en ella. */
export type CandidataDeBase = {
  base_datos: string;
  rotulo: string;
  /** Pregunta equivalente en esa base; `null` si la matriz de equivalencias no tiene una. */
  variable: string | null;
  /** La matriz la sugiere y sus opciones son las mismas. */
  sugerida: boolean;
  /** Por qué la sugerencia no se puede comparar tal cual, en llano; `null` si se puede. */
  causa: string | null;
};

const MOTIVO: Record<string, string> = {
  listas_distintas: "Sus opciones no son las mismas",
  sin_lista: "No tiene lista de opciones",
  variable_no_esta: "La pregunta no está en esta base",
  base_no_preparada: "La base no está preparada en Analítica",
};

/**
 * Las demás bases del estudio con la pregunta equivalente que sugiere el motor (`GET /equivalencias`). La matriz
 * sugiere; el analista confirma cada una. Una base sin sugerencia queda por elegir a mano.
 */
export function candidatasDeBases(
  lista: readonly BaseListada[],
  propia: string,
  equivalencias: EquivalenciasDePregunta | null,
): CandidataDeBase[] {
  const sugeridas = new Map<string, EquivalenciasDePregunta["sugerencias"][number]["bases"][number]>();
  for (const s of equivalencias?.sugerencias ?? []) for (const b of s.bases) if (!sugeridas.has(b.base_datos)) sugeridas.set(b.base_datos, b);
  return lista
    .filter((b) => b.base_datos !== propia && !b.faltante)
    .map((b) => {
      const s = sugeridas.get(b.base_datos);
      const sirve = !!s && s.mismas_opciones && !s.motivo;
      return {
        base_datos: b.base_datos,
        rotulo: b.rotulo,
        variable: s && s.motivo !== "variable_no_esta" && s.motivo !== "base_no_preparada" ? s.variable : null,
        sugerida: sirve,
        causa: s && !sirve ? MOTIVO[s.motivo ?? ""] ?? "No se puede comparar tal cual" : null,
      };
    });
}

/** La consulta del bloque comparando entre bases: la suya primero, después las confirmadas. */
export function consultaQueCompara(c: Consulta, propia: string, otras: readonly BaseComparada[]): Consulta {
  const variable = c.comparar_bases?.find((p) => p.base_datos === propia)?.variable ?? c.variables[0];
  const partes = [{ base_datos: propia, variable }, ...otras.filter((o) => o.base_datos !== propia)].slice(0, MAX_BASES_COMPARADAS);
  return { ...c, variables: [], cruce: null, filtro: null, items: [], base_datos: null, comparar_bases: partes };
}

/** La consulta de vuelta a una sola base: la pregunta de la parte de `base` (o la primera). */
export function consultaSinComparar(c: Consulta, base: string, basePagina: string): Consulta {
  const partes = c.comparar_bases ?? [];
  const parte = partes.find((p) => p.base_datos === base) ?? partes[0];
  const { comparar_bases: _partes, ...resto } = c;
  if (!parte) return resto;
  return { ...resto, variables: [parte.variable], base_datos: parte.base_datos === basePagina ? null : parte.base_datos };
}

/** Las partes de la comparación con una base cambiada, sumada o quitada. Con menos de dos, deja de comparar. */
export function conParte(c: Consulta, parte: BaseComparada | { base_datos: string; variable: null }, basePagina: string): Consulta {
  const actuales = c.comparar_bases ?? [];
  const sin = actuales.filter((p) => p.base_datos !== parte.base_datos);
  const siguientes = parte.variable === null ? sin : actuales.some((p) => p.base_datos === parte.base_datos)
    ? actuales.map((p) => (p.base_datos === parte.base_datos ? { base_datos: parte.base_datos, variable: parte.variable as string } : p))
    : [...actuales, { base_datos: parte.base_datos, variable: parte.variable }];
  if (siguientes.length < 2) return consultaSinComparar({ ...c, comparar_bases: siguientes.length ? siguientes : actuales }, siguientes[0]?.base_datos ?? basePagina, basePagina);
  return { ...c, comparar_bases: siguientes.slice(0, MAX_BASES_COMPARADAS) };
}

/** Preguntas que usa un gráfico: la suya, la de Comparar por, la de su filtro y las de sus cifras. */
function preguntasDelGrafico(c: Consulta): string[] {
  return [...c.variables, ...(c.cruce ? [c.cruce] : []), ...(c.filtro ? [c.filtro.variable] : []), ...c.items.flatMap((i) => i.variables)];
}

/**
 * Efecto de cambiar la base de una página: de sus gráficos con pregunta que heredan la base de la página (los
 * que tienen base propia o comparan bases no cambian), cuántos usan una pregunta que la base nueva no tiene.
 * `preguntasDeLaNueva` son las preguntas de la base nueva; el cruce es por nombre de pregunta, que es como el
 * motor la busca.
 */
export function graficosSinPreguntaAlCambiarDeBase(
  pagina: Pick<Pagina, "bloques">,
  preguntasDeLaNueva: readonly string[],
): { conPregunta: number; sinPregunta: number; bloquesSinPregunta: string[] } {
  const enLaNueva = new Set(preguntasDeLaNueva);
  let conPregunta = 0;
  const bloquesSinPregunta: string[] = [];
  for (const b of pagina.bloques) {
    const c = b.consulta;
    if (!c || c.base_datos || c.comparar_bases?.length) continue;
    const usadas = preguntasDelGrafico(c);
    if (!usadas.length) continue;
    conPregunta += 1;
    if (usadas.some((v) => !enLaNueva.has(v))) bloquesSinPregunta.push(b.id);
  }
  return { conPregunta, sinPregunta: bloquesSinPregunta.length, bloquesSinPregunta };
}
