// Pregunta primero, después la forma (revamp de Gráficos, G7 y propuesta de interfaz, "Agregar un gráfico"). Al elegir la
// pregunta, el gráfico toma la forma de fábrica de su tipo; las formas que la pregunta no admite se ven apagadas con lo
// que les falta, no se esconden. El tipo de cada pregunta lo da el inventario del estudio (`tipoDe`, con el mismo
// criterio que cuenta las preguntas: graficos_inventario.R) y lo que admite cada graficador, su `usa` del catálogo.
// Módulo puro: el selector lo pinta y los tests lo prueban solo.

import type { ArgMetadata, GraficadorMetadata, GraficadorRef } from "../../../../api/graficos";
import type { InventarioPublico, TipoDePregunta } from "../../../../api/graficosInventario";
import { CATALOGO_GRAFICOS } from "../../iconos/catalogoTipos.generated";
import { esSoloDeIndicadores } from "../../indicadoresEnLamina";
import { esRefIndicador } from "../../refIndicador";
import { parseVarRef } from "../../useVariables";

/** La forma de fábrica de cada tipo de pregunta (propuesta aprobada, "Cada tipo de pregunta trae una forma de fábrica"). */
const FABRICA: Readonly<Record<TipoDePregunta, string>> = {
  escala: "p_barras_apiladas",
  opcion_unica: "p_barras_categoricas",
  multiple: "p_barras_agrupadas",
  orden: "p_ranking",
  numerica: "p_histograma",
  abierta: "p_citas",
};

/** "de escala", "de opción única"…: el tipo en una frase ("Pide una pregunta de escala"). */
const EN_FRASE: Readonly<Record<TipoDePregunta, string>> = {
  escala: "de escala",
  opcion_unica: "de opción única",
  multiple: "de opción múltiple",
  orden: "de ordenamiento",
  numerica: "numérica",
  abierta: "abierta",
};

export const NOMBRE_TIPO_PREGUNTA: Readonly<Record<TipoDePregunta, string>> = {
  escala: "Escala",
  opcion_unica: "Opción única",
  multiple: "Opción múltiple",
  orden: "Ordenamiento",
  numerica: "Numérica",
  abierta: "Abierta",
};

/**
 * El tipo de la pregunta según el inventario. `ref` puede llevar la base (`docentes$p5`); sin ella se busca en
 * `baseSuelta` y, si no, en la única base que la tenga. `null` si el inventario no la conoce.
 */
export function tipoDePregunta(
  ref: string | null | undefined,
  inventario: readonly InventarioPublico[],
  baseSuelta?: string | null,
): TipoDePregunta | null {
  const { source, name } = parseVarRef(ref ?? "");
  if (!name) return null;
  const en = (base: string | null | undefined) => (base ? inventario.find((b) => b.base === base)?.tipoDe?.[name] ?? null : null);
  if (source) return en(source);
  const suelta = en(baseSuelta);
  if (suelta) return suelta;
  const tipos = [...new Set(inventario.map((b) => b.tipoDe?.[name]).filter((t): t is TipoDePregunta => !!t))];
  return tipos.length === 1 ? tipos[0] : null;
}

/** La forma de fábrica (un graficador) para una pregunta de ese tipo. Una de opción única con dos opciones va en "Sí o
 *  no" cuando el registro la ofrece. */
export function formaDeFabrica(tipo: TipoDePregunta, opciones?: number, disponibles?: ReadonlySet<string>): string {
  const ok = (g: string) => !disponibles || disponibles.has(g);
  if (tipo === "opcion_unica" && opciones === 2 && ok("p_dicotomica")) return "p_dicotomica";
  return FABRICA[tipo];
}

/**
 * Lo que le falta al graficador para dibujar la pregunta elegida, en una línea ("Pide una pregunta de escala"), o `null`
 * si la admite. Sin pregunta elegida, o con un graficador que no pide un tipo (la cifra, los de indicadores), nada.
 */
export function faltaParaPregunta(graficador: string, tipo: TipoDePregunta | null): string | null {
  if (!tipo) return null;
  const usa = CATALOGO_GRAFICOS.find((g) => g.name === graficador)?.usa;
  if (!usa || usa.pregunta.includes("cualquiera")) return null;
  if (usa.pregunta.includes(tipo)) return null;
  const tipos = usa.pregunta.filter((t): t is TipoDePregunta => t !== "cualquiera").map((t) => EN_FRASE[t]);
  return `Pide una pregunta ${tipos.length > 1 ? `${tipos.slice(0, -1).join(", ")} o ${tipos[tipos.length - 1]}` : tipos[0]}`;
}

const VAR_UNA = new Set(["variable", "variable_opt"]);

// Modos de las multiapiladas que leen la pregunta suelta en `var` (una pregunta por público) e ignoran `vars`.
const MODOS_DE_UNA = new Set(["cruce"]);

/**
 * El argumento donde el graficador lee la pregunta: `var` si la pide sola, `vars` si pide una lista. Con los args del
 * gráfico, manda su modo: las multiapiladas en modo "cruce" leen `var`.
 */
export function argDePregunta(
  meta: Pick<GraficadorMetadata, "args"> | null | undefined,
  valores?: Record<string, unknown> | null,
): { nombre: string; lista: boolean } | null {
  const args: readonly ArgMetadata[] = meta?.args ?? [];
  const una = args.find((a) => a.name === "var" && VAR_UNA.has(String(a.tipo_input)));
  const lista = args.find((a) => a.name === "vars" && String(a.tipo_input) === "variables_list");
  const modo = valores?.modo;
  if (lista && una && typeof modo === "string" && MODOS_DE_UNA.has(modo)) return { nombre: "var", lista: false };
  // Las multiapiladas declaran las dos: la lista manda (su `var` es el modo de una pregunta por público).
  if (lista && (!una || una.tipo_input === "variable_opt")) return { nombre: "vars", lista: true };
  if (una) return { nombre: "var", lista: false };
  return null;
}

/** El gráfico con la pregunta puesta donde la lee su graficador; si no la lee de un arg conocido, sin cambios. */
export function conPregunta(grafico: GraficadorRef, meta: Pick<GraficadorMetadata, "args"> | null | undefined, ref: string): GraficadorRef {
  const arg = argDePregunta(meta, grafico.args);
  if (!arg || !ref) return grafico;
  // Un gráfico de indicadores no lee preguntas ni columnas de la base, tampoco la que guarda un puntaje.
  if (esSoloDeIndicadores(grafico.graficador) && !esRefIndicador(ref)) return grafico;
  const previo = (grafico.args ?? {})[arg.nombre];
  // Una lista que ya trae la pregunta se conserva entera: cambiar de forma no deja caer las demás preguntas.
  if (arg.lista && Array.isArray(previo) && previo.includes(ref)) return grafico;
  return { ...grafico, args: { ...(grafico.args ?? {}), [arg.nombre]: arg.lista ? [ref] : ref } };
}

/** La pregunta que hay que escribir al aplicar: solo la que el analista eligió y no es la que la ranura ya tiene. */
export function preguntaQueCambia(elegida: string | null | undefined, actual: string | null | undefined): string | null {
  return elegida && elegida !== actual ? elegida : null;
}

/** Cuántas formas de una familia dibujan la pregunta: una forma cuenta si alguna de sus versiones la admite. */
export function formasQueAdmiten(entradas: readonly { graficadores: readonly string[] }[], tipo: TipoDePregunta | null): number {
  if (!tipo) return entradas.length;
  return entradas.filter((e) => e.graficadores.some((g) => !faltaParaPregunta(g, tipo))).length;
}
