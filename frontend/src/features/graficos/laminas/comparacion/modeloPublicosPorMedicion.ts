// Públicos de "Resultado por medición", sin interfaz: cuáles puede llevar el gráfico y qué se guarda al apagar uno.

import type { PreguntaElegible, PublicoComparado } from "../../../../api/graficosMediciones";
import { gruposExcluidos as listaDe } from "../cruce/modeloGrupos";
import { refsDe } from "./modeloQueSeCompara";

/** Los públicos de las bases que nombran sus preguntas; sin base en la pregunta, todos. */
export function publicosDelGrafico(todos: readonly PublicoComparado[], vars: unknown): PublicoComparado[] {
  const bases = new Set(refsDe(vars).filter((v) => v.includes("$")).map((v) => v.split("$")[0]));
  return bases.size ? todos.filter((p) => bases.has(p.clave.split("|")[0])) : [...todos];
}

/** Rótulos de los públicos sin panel. El plan guarda claves; uno escrito a mano puede llevar nombres. */
export function apagadosDe(publicos: readonly PublicoComparado[], elegidos: unknown): string[] {
  const suyos = listaDe(elegidos);
  return publicos.filter((p) => (suyos.length ? !suyos.includes(p.clave) && !suyos.includes(p.rotulo) : !p.visible)).map((p) => p.rotulo);
}

/** Las claves que se guardan; vacío si quedan los mismos que muestra el informe. */
export function publicosTrasApagar(publicos: readonly PublicoComparado[], apagados: readonly string[]): string[] {
  const suyos = publicos.filter((p) => !apagados.includes(p.rotulo));
  return publicos.every((p) => suyos.includes(p) === p.visible) ? [] : suyos.map((p) => p.clave);
}

/** ¿El gráfico pide más de un panel por público? Varias preguntas, o varias respuestas de una que admite varias. */
export function conVariosPaneles(candidatas: readonly PreguntaElegible[], vars: unknown, corte: unknown): boolean {
  const variables = new Set(refsDe(vars).map((v) => v.split("$").at(-1)!));
  const respuestas = (Array.isArray(corte) ? corte : String(corte ?? "").split(",")).filter((c) => String(c).trim()).length;
  return variables.size > 1 || (respuestas > 1 && candidatas.some((c) => variables.has(c.variable) && c.tipo === "varias"));
}
